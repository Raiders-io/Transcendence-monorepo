import { execFile } from 'node:child_process'
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { Worker } from 'node:worker_threads'

const execFileAsync = promisify(execFile)
const MAX_SOURCE_LENGTH = 100_000
const TIMEOUT_MS = 2_000
const WASI_SYSROOT_CANDIDATES = [
  {
    root: '/usr/share/wasi-sysroot',
    include: '/usr/share/wasi-sysroot/include/wasm32-wasip1',
  },
  {
    root: '/usr/share/wasi-sysroot',
    include: '/usr/share/wasi-sysroot/include',
  },
  {
    root: '/usr',
    include: '/usr/include/wasm32-wasi',
  },
  {
    root: '/usr/lib/wasm32-wasi',
    include: '/usr/lib/wasm32-wasi/include',
  },
]
const WASI_MODULE = 'wasi_snapshot_preview1'
const ALLOWED_WASI_IMPORTS = new Set(['fd_write', 'proc_exit'])
const FORBIDDEN_C_IDENTIFIERS =
  /\b(printf|fprintf|sprintf|snprintf|vprintf|vfprintf|vsprintf|vsnprintf|puts|fputs|putchar|fputc|putc|fwrite|fflush|scanf|fscanf|sscanf|getchar|gets|fgets|fread|read|open|close|system|popen|fork|execv|execve|execl|execvp|execle|socket|connect|send|recv|bind|listen|accept)\b/

type WasmImportEntry = { module: string; name: string; kind: string }
const wasmApi = (
  globalThis as typeof globalThis & {
    WebAssembly: {
      Module: {
        new (bytes: Buffer): unknown
        imports(module: unknown): WasmImportEntry[]
      }
    }
  }
).WebAssembly

type WasmWorkerResult = { output: string } | { error: string }

const wasmWorker = `
  const { parentPort, workerData } = require('node:worker_threads')
  const { openSync, readFileSync, closeSync, unlinkSync } = require('node:fs')
  const { WASI } = require('node:wasi')

  try {
    const outputFd = openSync(workerData.outputPath, 'w+')
    const wasi = new WASI({
      version: 'preview1',
      returnOnExit: true,
      args: [workerData.moduleName],
      env: {},
      preopens: {},
      stdout: outputFd,
      stderr: outputFd,
    })
    const module = new WebAssembly.Module(workerData.wasm)
    const instance = new WebAssembly.Instance(module, {
      wasi_snapshot_preview1: wasi.wasiImport,
    })
    wasi.start(instance)
    closeSync(outputFd)
    const output = readFileSync(workerData.outputPath, 'utf8')
    unlinkSync(workerData.outputPath)
    parentPort.postMessage({ output })
  } catch (error) {
    parentPort.postMessage({
      error: error instanceof Error ? error.message : String(error),
    })
  }
`

async function runWasm(wasm: Buffer, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(wasmWorker, {
      eval: true,
      workerData: { wasm, outputPath, moduleName: 'c-function' },
    })
    const timeout = setTimeout(() => {
      void worker.terminate()
      reject(new Error('C function execution timed out'))
    }, TIMEOUT_MS)

    worker.once('message', (result: WasmWorkerResult) => {
      clearTimeout(timeout)
      if ('error' in result) {
        reject(new Error(result.error))
      } else {
        resolve(result.output)
      }
    })
    worker.once('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
  })
}

async function compile(sourcePath: string, outputPath: string): Promise<void> {
  const configuredSysroot = process.env.WASI_SYSROOT
  const sysrootCandidates = configuredSysroot
    ? [
        { root: configuredSysroot, include: join(configuredSysroot, 'include') },
        {
          root: configuredSysroot,
          include: join(configuredSysroot, 'include', 'wasm32-wasip1'),
        },
        {
          root: configuredSysroot,
          include: join(configuredSysroot, 'include', 'wasm32-wasi'),
        },
      ]
    : WASI_SYSROOT_CANDIDATES
  let wasiPaths: (typeof WASI_SYSROOT_CANDIDATES)[number] | undefined

  for (const paths of sysrootCandidates) {
    try {
      await access(join(paths.include, 'unistd.h'))
      wasiPaths = paths
      break
    } catch {
      continue
    }
  }

  if (!wasiPaths) {
    throw new Error(
      'WASI libc headers are unavailable. Install wasi-libc or set WASI_SYSROOT to a directory containing include/unistd.h'
    )
  }

  try {
    await execFileAsync(
      'clang',
      [
        '--target=wasm32-wasip1',
        `--sysroot=${wasiPaths.root}`,
        `-isystem${wasiPaths.include}`,
        '-Wall',
        '-Wextra',
        '-Werror',
        sourcePath,
        '-o',
        outputPath,
      ],
      { timeout: TIMEOUT_MS, maxBuffer: 1024 * 1024 }
    )
  } catch (error) {
    const err = error as { stderr?: string; stdout?: string; message?: string }
    const details = (err.stderr || err.stdout || err.message || 'Compilation failed')
      .toString()
      .trim()
    throw new Error(details || 'Compilation failed')
  }
  const compiledModule = new wasmApi.Module(await readFile(outputPath))
  const disallowedImports = wasmApi.Module.imports(compiledModule).filter(
    (entry) => entry.module !== WASI_MODULE || !ALLOWED_WASI_IMPORTS.has(entry.name)
  )

  if (disallowedImports.length > 0) {
    throw new Error(
      `Unsupported imports: ${disallowedImports
        .map((entry) => `${entry.module}.${entry.name}`)
        .join(', ')}`
    )
  }
}

async function compileSources(
  directory: string,
  mainCode: string,
  functionCode: string,
  name: string
): Promise<string> {
  const sourcePath = join(directory, `${name}.c`)
  const outputPath = join(directory, `${name}.wasm`)
  await writeFile(sourcePath, `${mainCode}\n${functionCode}`, 'utf8')
  await compile(sourcePath, outputPath)
  return outputPath
}

function normalizeOutput(output: string): string {
  return output.replace(/\r\n/g, '\n')
}

function assertWriteOnlySource(...sources: string[]) {
  const source = sources.join('\n')
  if (FORBIDDEN_C_IDENTIFIERS.test(source)) {
    throw new Error(
      'Only write() is allowed for C function output. Remove other standard library calls.'
    )
  }
}

export async function validateCFunctionSources(
  mainCode: string,
  referenceFunctionCode: string
): Promise<void> {
  if (mainCode.length > MAX_SOURCE_LENGTH || referenceFunctionCode.length > MAX_SOURCE_LENGTH) {
    throw new Error('C source exceeds the allowed size')
  }

  assertWriteOnlySource(mainCode, referenceFunctionCode)

  const directory = await mkdtemp(join(tmpdir(), 'exam-c-authoring-'))
  try {
    await compileSources(directory, mainCode, referenceFunctionCode, 'reference')
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

export async function compareCFunctionOutputs(
  mainCode: string,
  userFunctionCode: string,
  referenceFunctionCode: string
): Promise<boolean> {
  if (mainCode.length > MAX_SOURCE_LENGTH || referenceFunctionCode.length > MAX_SOURCE_LENGTH) {
    throw new Error('C source exceeds the allowed size')
  }
  if (userFunctionCode.length > MAX_SOURCE_LENGTH) {
    return false
  }
  try {
    assertWriteOnlySource(mainCode, referenceFunctionCode, userFunctionCode)
  } catch {
    return false
  }

  const directory = await mkdtemp(join(tmpdir(), 'exam-c-function-'))
  try {
    const userSource = join(directory, 'user.c')
    const referenceSource = join(directory, 'reference.c')
    const userWasm = join(directory, 'user.wasm')
    const referenceWasm = join(directory, 'reference.wasm')
    const userOutput = join(directory, 'user.output')
    const referenceOutput = join(directory, 'reference.output')

    await Promise.all([
      writeFile(userSource, `${mainCode}\n${userFunctionCode}`, 'utf8'),
      writeFile(referenceSource, `${mainCode}\n${referenceFunctionCode}`, 'utf8'),
    ])

    await compile(referenceSource, referenceWasm)
    try {
      await compile(userSource, userWasm)
    } catch {
      return false
    }

    const [userModule, referenceModule] = await Promise.all([
      readFile(userWasm),
      readFile(referenceWasm),
    ])
    const referenceResult = normalizeOutput(await runWasm(referenceModule, referenceOutput))
    let userResult: string
    try {
      userResult = normalizeOutput(await runWasm(userModule, userOutput))
    } catch {
      return false
    }

    return userResult === referenceResult
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
