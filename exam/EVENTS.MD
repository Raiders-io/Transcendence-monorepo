# Events for the message broker service

Events followed :

- `exam.question.submitted`
- `exam.question.deleted`
- `exam.created`
- `exam.deleted`
- `exam.paper.started`
- `exam.paper.submitted`
- `exam.paper.deleted`

Events created :

- `exam.question.submitted`
- `exam.question.deleted`
- `exam.created`
- `exam.deleted`
- `exam.paper.submitted`
- `exam.paper.started`
- `exam.paper.deleted`


## `exam.question.submitted`

Published when a question is added to an exam.

payload :

```json
{
  "question": {
    "id": "<question UUID>",
    "title": "<question title>",
    "questionType": "<question type>",
    "goodAnswers": [],
    "badAnswers": [],
    "starterCode": null,
    "referenceCode": null,
    "description": null
  },
  "submissionDate": "<ISO 8601 timestamp>"
}
```

## `exam.question.deleted`

Published when a question is deleted from an exam.

payload :

```json
{
  "question": {
    "id": "<question UUID>",
    "title": "<question title>",
    "questionType": "<question type>",
    "goodAnswers": [],
    "badAnswers": [],
    "starterCode": null,
    "referenceCode": null,
    "description": null
  },
  "submissionDate": "<ISO 8601 timestamp>"
}
```

## `exam.created`

Published when the creation of an exam is validated.

payload :

```json
{
  "exam": {},
  "examCreationDate": "<ISO 8601 timestamp>"
}
```

## `exam.deleted`

Published when an exam is deleted.

payload :

```json
{
  "exam": {},
  "deletedAt": "<ISO 8601 timestamp>",
  "deletedBy": "<user UUID or null>"
}
```

## `exam.paper.started`

Published when a student starts an exam paper.

{
  "examPaper": {},
  "startedAt": "<ISO 8601 timestamp>"
}

## `exam.paper.deleted`

Published when an exam paper is deleted.

{
  "examPaper": {},
  "deletedAt": "<ISO 8601 timestamp>",
  "deletedBy": "<user UUID or null>"
}

## `exam.paper.submitted`

Published after an exam paper has been graded and saved. Draft answer updates do not publish this event.

Stream: `EXAM_EVENTS_STREAM`

Payload:

```json
{
  "examPaper": {},
  "exam": null,
  "completedAt": "<ISO 8601 timestamp>",
  "studentId": "<user UUID>",
  "scorePercent": 85,
  "earnedPoints": 17,
  "totalPoints": 20
}
```

`scorePercent` is an integer from 0 to 100 (0 when the exam has no points). `earnedPoints` and `totalPoints` are the raw grading values. `examPaper.id` is stable for a submission and should be used by consumers as an idempotency key.
