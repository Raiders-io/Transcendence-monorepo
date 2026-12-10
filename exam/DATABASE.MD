# Database Schema

## Overview

This document describes the database structure of the application, including users, authentication tokens, questions, exams, exam attempts, and answers.

The schema is represented using a Mermaid entity-relationship diagram (ERD).

## Entity Relationship Diagram

```mermaid
erDiagram
    users {
        UUID id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR password
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    auth_access_tokens {
        INTEGER id PK
        UUID tokenable_id FK
        VARCHAR type
        VARCHAR name
        VARCHAR hash
        TEXT abilities
        TIMESTAMP created_at
        TIMESTAMP updated_at
        TIMESTAMP last_used_at
        TIMESTAMP expires_at
    }

    questions {
        UUID id PK
        VARCHAR title
        ENUM question_type
        JSON good_answers
        JSON bad_answers
        TEXT starter_code
        TEXT reference_code
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    exams {
        UUID id PK
        VARCHAR title
        TEXT description
        UUID lesson_related_id
        UUID user_id
        JSON questions
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    exams_questions {
        UUID id PK
        UUID exam_id FK
        UUID question_id FK
        INTEGER position
        INTEGER points
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    exam_papers {
        UUID id PK
        UUID user_id FK
        UUID exam_id FK
        TIMESTAMP started_at
        TIMESTAMP completed_at
        INTEGER score
        INTEGER total_points
        ENUM status
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    exam_paper_answers {
        UUID id PK
        UUID exam_paper_id FK
        UUID exams_question_id FK
        TEXT answer
        BOOLEAN is_correct
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    users ||--o{ auth_access_tokens : "owns"
    users ||--o{ exam_papers : "takes"
    exams ||--o{ exam_papers : "is used for"
    exams ||--o{ exams_questions : "contains"
    questions ||--o{ exams_questions : "is associated with"
    exam_papers ||--o{ exam_paper_answers : "contains"
    exams_questions ||--o{ exam_paper_answers : "receives"
```

## Tables Description

### 1. `users`

Stores user account information.

| Column                     | Description                           |
| -------------------------- | ------------------------------------- |
| `id`                       | Unique user identifier (primary key). |
| `full_name`                | User's full name.                     |
| `email`                    | User's email address (unique).        |
| `password`                 | Hashed password.                      |
| `created_at`, `updated_at` | Account timestamps.                   |

### 2. `auth_access_tokens`

Stores authentication access tokens associated with users.

| Column                       | Description                             |
| ---------------------------- | --------------------------------------- |
| `id`                         | Token identifier (primary key).         |
| `tokenable_id`               | References the associated user.         |
| `type`                       | Token type.                             |
| `name`                       | Optional token name.                    |
| `hash`                       | Token hash.                             |
| `abilities`                  | Token permissions.                      |
| `created_at`, `updated_at`   | Record timestamps.                      |
| `last_used_at`, `expires_at` | Token usage and expiration information. |

### 3. `questions`

Stores the questions available for exams.

| Column                     | Description                                                |
| -------------------------- | ---------------------------------------------------------- |
| `id`                       | Unique question identifier (primary key).                  |
| `title`                    | Question title.                                            |
| `question_type`            | Question type (`DEFAULT`, `MCQ`, `TEXT`, or `C_FUNCTION`). |
| `good_answers`             | JSON data containing correct answers.                      |
| `bad_answers`              | JSON data containing incorrect answers.                    |
| `starter_code`             | Optional starter code for programming questions.           |
| `reference_code`           | Optional reference code.                                   |
| `created_at`, `updated_at` | Record timestamps.                                         |

### 4. `exams`

Stores exam definitions.

| Column                     | Description                                |
| -------------------------- | ------------------------------------------ |
| `id`                       | Unique exam identifier (primary key).      |
| `title`                    | Exam title.                                |
| `description`              | Optional exam description.                 |
| `lesson_related_id`        | Optional identifier for a related lesson.  |
| `user_id`                  | Identifier of the associated user.         |
| `questions`                | Optional JSON representation of questions. |
| `created_at`, `updated_at` | Record timestamps.                         |

### 5. `exams_questions`

Junction table connecting exams and questions.

| Column                     | Description                                         |
| -------------------------- | --------------------------------------------------- |
| `id`                       | Unique association identifier (primary key).        |
| `exam_id`                  | References an exam.                                 |
| `question_id`              | References a question.                              |
| `position`                 | Question order within the exam.                     |
| `points`                   | Optional number of points assigned to the question. |
| `created_at`, `updated_at` | Record timestamps.                                  |

The combination of `exam_id` and `question_id` is unique, preventing the same question from being added to an exam more than once.

### 6. `exam_papers`

Stores individual exam attempts made by users.

| Column                     | Description                                         |
| -------------------------- | --------------------------------------------------- |
| `id`                       | Unique exam attempt identifier (primary key).       |
| `user_id`                  | References the user taking the exam.                |
| `exam_id`                  | References the exam being taken.                    |
| `started_at`               | Start timestamp.                                    |
| `completed_at`             | Optional completion timestamp.                      |
| `score`                    | Optional score obtained.                            |
| `total_points`             | Optional maximum score.                             |
| `status`                   | Attempt status (`draft`, `submitted`, or `graded`). |
| `created_at`, `updated_at` | Record timestamps.                                  |

### 7. `exam_paper_answers`

Stores answers submitted during an exam attempt.

| Column                     | Description                                          |
| -------------------------- | ---------------------------------------------------- |
| `id`                       | Unique answer identifier (primary key).              |
| `exam_paper_id`            | References the exam attempt.                         |
| `exams_question_id`        | References the question associated with the exam.    |
| `answer`                   | Answer provided by the user.                         |
| `is_correct`               | Indicates whether the answer is correct, when known. |
| `created_at`, `updated_at` | Record timestamps.                                   |

## Relationships

| Relationship                             | Description                                    |
| ---------------------------------------- | ---------------------------------------------- |
| `users` → `auth_access_tokens`           | A user can have multiple access tokens.        |
| `users` → `exam_papers`                  | A user can have multiple exam attempts.        |
| `exams` → `exam_papers`                  | An exam can have multiple attempts.            |
| `exams` → `exams_questions`              | An exam can contain multiple questions.        |
| `questions` → `exams_questions`          | A question can belong to multiple exams.       |
| `exam_papers` → `exam_paper_answers`     | An attempt can contain multiple answers.       |
| `exams_questions` → `exam_paper_answers` | An answer refers to a question within an exam. |

## Key Legend

| Symbol     | Meaning                  |
| ---------- | ------------------------ |
| `PK`       | Primary key              |
| `FK`       | Foreign key              |
| `UK`       | Unique key               |
| `\|\|--o{` | One-to-many relationship |

## Notes and Considerations

- **Foreign keys:** The `exams.user_id` column does not currently have an active foreign key constraint in the provided migrations.
- **Lesson relationship:** The target table for `exams.lesson_related_id` was not included in the provided migrations.
- **Questions stored as JSON:** The `exams.questions` column may be redundant because the `exams_questions` table already manages exam-question associations.
- **Authentication tokens:** The `tokenable_id` column references `users.id` in the provided migration, with cascading deletion enabled.
- **Data integrity:** Consider adding a unique constraint on `(exam_paper_id, exams_question_id)` if each exam attempt should have only one answer per question.
