# Database

Schema representing the database.

```mermaid
erDiagram
    conversations ||--o{ conversation_participants : "has"
    conversations ||--o{ messages : "contains"

    conversations {
        int id PK
        timestamp created_at
        timestamp updated_at
    }

    conversation_participants {
        int id PK
        int conversation_id FK
        uuid user_id
        timestamp joined_at
    }

    messages {
        int id PK
        int conversation_id FK
        uuid sender_id
        text content
        timestamp read_at
        timestamp created_at
    }
```
