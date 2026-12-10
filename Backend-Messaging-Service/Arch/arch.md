# Arch

The messaging service manages conversations and real-time messages.
It exposes two levels :

- API : load the list of conversations and the message
  history.
- WebSocket : create/join conversations and send messages

## Socket connection and authentication

```mermaid
sequenceDiagram
    actor C as Client
    participant N as Nginx
    participant G as API Gateway
    participant M as Messaging Service
    participant A as Auth Service

    C->>N: WebSocket upgrade
    N->>G: Connection upgrade
    G->>M: Connection upgrade
    M->>A: Verify User Auth
	A->>M: Confirm User
	M->>M: Join conversation rooms
	M->>C: Connected

```

## Sending a message

```mermaid
sequenceDiagram
    actor C as Client
    participant M as Messaging Service
    participant DB@{ "type" : "database" }
    participant R as Converation room

    C->>M: message:send
    M->>DB: Check if client is in conversation
	M->>DB: INSERT message
	DB-->>M: message created
	M->>R: message:received
	R-->>C: message:received (to all connected participants)
```
