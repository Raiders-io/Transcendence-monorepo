# API Doc

## HTTP Routes

### `GET /conversations`

Returns the conversations the authenticated user belongs to.

**Response**

```json
{
  "data": [
    {
      "id": 1,
      "participantIds": [UUID, "..."],
      "lastMessage": { "...": "..." },
      "createdAt": DATE,
      "updatedAt": DATE,
    }
  ]
}
```

### `GET /conversations/:id/messages`

Returns a block of 30 messages for a conversation. Without `before`: returns the 30 most recent messages. With `before=<id>`: returns the 30 messages immediately older that id.

**Response — `200 OK`**

```json
{
  "data": [
    {
      "id": 7,
      "conversationId": 1,
      "senderId": UUID,
      "content": "...",
      "readAt": DATE,
      "createdAt": DATE,
    }
  ]
}
```

## WebSocket

### Client -> Server events

Events the client emits to the server.

| Event                 | Payload                                       | Result                                                                                    |
| --------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `conversation:create` | `{ participantIds: string[] }`                | Creates (or reuses) a conversation, then emits `conversation:created` back to the sender. |
| `conversation:join`   | `{ conversationId: number }`                  | Joins the conversation room, then emits `conversation:joined`                             |
| `message:send`        | `{ conversationId: number, content: string }` | Persists the message and broadcasts `message:received` to every participant.              |

---

### Server -> Client events

Events the server emits to the client.

| Event                  | Payload                      | Emitted when                                                       |
| ---------------------- | ---------------------------- | ------------------------------------------------------------------ |
| `conversation:created` | `{ conversationId: number }` | A `conversation:create` success (sent to the creator).             |
| `conversation:joined`  | `{ conversationId: number }` | A `conversation:join` success (sent to the joiner).                |
| `message:received`     | `Message`                    | A message is sent to the conversation (broadcast to the room).     |
| `error`                | `{ message: string }`        | Any handler fails (validation, not a participant, internal error). |
