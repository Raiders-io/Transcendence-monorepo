# Minor Module: Container and dependency security

This document justifies the **Minor module** (1 point) of the Transcendence project: hardening and optimizing Docker images, separating Docker networks, and managing vulnerabilities in npm dependencies.

## 1. Why this module

Transcendence is made up of several services that run as Docker containers and communicate over the network. Building smaller, hardened images and limiting which services can communicate directly reduces the resources needed to run the platform and its exposure to security risks. The services also rely on npm packages, whose vulnerabilities need to be reviewed and addressed as part of maintaining the application.

## 2. What we implemented

### Hardened and optimized images

The Node.js service Dockerfiles use multi-stage builds to separate dependency installation, application building, and the production runtime. Production stages use Docker Hardened Images (DHI) for Node.js, and install only production npm dependencies with `npm ci --omit=dev`. This keeps development dependencies and build tooling out of the runtime image, reducing its size and the packages present in production.

For example, see the production stages in [Backend-User-Service/Dockerfile](../Backend-User-Service/Dockerfile), [Backend_Auth-Service/Dockerfile](../Backend_Auth-Service/Dockerfile), and [deployment/srcs/api-gateway/Dockerfile](../deployment/srcs/api-gateway/Dockerfile).

### Separated Docker networks

Services are attached only to the networks required for their communication. The deployment defines a dedicated internal gateway network, while the shared API and monitoring networks are created as internal networks. Service-specific internal networks also separate API containers from their databases; for example, the User service API and PostgreSQL database communicate over `user-backend`.

This segmentation limits unnecessary network reachability between the public entry point, APIs, databases, and monitoring components. See [deployment/srcs/compose.yml](../deployment/srcs/compose.yml), [deployment/Makefile](../deployment/Makefile), and [Backend-User-Service/docker-compose.yml](../Backend-User-Service/docker-compose.yml).

### npm vulnerability management

We reviewed npm dependency vulnerabilities and addressed affected packages by updating dependencies and their lockfiles. The Docker builds use `npm ci` to install the versions recorded in those lockfiles, keeping builds reproducible and ensuring that the remediated dependency versions are used.

## 3. How it adds value

- Smaller production images reduce storage and transfer costs.
- Hardened runtime images and the exclusion of development dependencies reduce the components available to an attacker in production.
- Internal, purpose-specific Docker networks reduce unnecessary communication paths between services.
- Updating vulnerable npm dependencies reduces known risks in the application’s supply chain, while lockfile-based installs make the selected versions consistent across builds.

## 4. Why it deserves Minor status (1 point)

This work improves the security and efficiency of the existing deployment rather than introducing a new standalone feature or a large independent system. It requires practical work across container builds, service networking, and dependency maintenance, and provides meaningful value by reducing image size and limiting the attack surface of the project.
