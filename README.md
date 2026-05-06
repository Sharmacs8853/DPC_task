# DPC Task - Asynchronous Task Processing System

A robust backend system for submitting tasks, tracking progress, handling retries, and failures with real-time updates using WebSockets.

## 🎯 Overview

DPC Task is a full-featured task processing system built with **NestJS**, **MongoDB**, **BullMQ**, and **Redis**. It provides a clean API for task management with background job processing, automatic retry logic, and real-time WebSocket updates.

## ✨ Features

- ✅ **Asynchronous Task Processing** - Background processing with 2-5 second delays
- ✅ **Retry Logic** - Automatic retries up to 3 times with exponential backoff
- ✅ **Failure Simulation** - ~30% random failure rate for testing
- ✅ **Idempotency** - Prevents duplicate tasks using idempotency keys
- ✅ **Real-time Updates** - WebSocket support for live task status updates
- ✅ **Redis Caching** - Task status cached with 30-60 second TTL
- ✅ **Concurrent Request Handling** - Safe handling of multiple simultaneous requests
- ✅ **Logging** - Winston logger for comprehensive logging
- ✅ **Docker Support** - Docker and Docker Compose ready
- ✅ **Clean Architecture** - Modular, scalable design

## 🏗️ Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                    NestJS Application                        │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │  REST API    │    │  WebSocket   │    │   Logger     │  │
│  │  (Express)   │    │   Gateway    │    │  (Winston)   │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
│         ▲                    ▲                                │
│         │                    │                                │
│  ┌─────────────────────────────────────────┐                │
│  │      TasksService                       │                │
│  │  ├─ createTask()                       │                │
│  │  ├─ getTaskById()                      │                │
│  │  ├─ getAllTasks()                      │                │
│  │  └─ invalidateTaskCache()              │                │
│  └─────────────────────────────────────────┘                │
│         ▲                    ▲                                │
│         │                    │                                │
│  ┌─────────────────┐   ┌──────────────────┐                │
│  │  QueueService   │   │  CacheService    │                │
│  │  (BullMQ)       │   │  (Redis)         │                │
│  └─────────────────┘   └──────────────────┘                │
│         ▲                         ▲                          │
└─────────┼─────────────────────────┼──────────────────────────┘
          │                         │
    ┌─────▼─────┐           ┌───────▼────────┐
    │  MongoDB  │           │     Redis      │
    │ (Storage) │           │ (Cache/Queue)  │
    └───────────┘           └────────────────┘

┌───────────────────────────────────────────────────────────────┐
│                    Queue Worker (Separate Process)             │
├───────────────────────────────────────────────────────────────┤
│  ├─ taskWorker (BullMQ)                                        │
│  ├─ Process tasks with retry                                  │
│  ├─ Update task status                                        │
│  └─ Broadcast updates via Redis Pub/Sub                       │
└───────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Task Creation**
   ```
   Client POST /tasks → Create task in MongoDB → Add to BullMQ queue → Return task ID
   ```

2. **Task Processing**
   ```
   BullMQ Worker → Process (2-5s) → ~30% fail → Retry (max 3) → Update status → Cache invalidation
   ```

3. **Real-time Updates**
   ```
   Task Status Change → WebSocket Event → Connected clients receive update → UI updates
   ```

4. **Caching Strategy**
   ```
   Request → Check Redis cache → If miss, fetch from MongoDB → Cache with TTL → Return
   ```

## 📋 Task States

```
┌─────────┐
│ Pending │  Initial state when task is created
└────┬────┘
     │
     ▼
┌──────────────┐
│ Processing   │  Task is being processed by worker
└─────┬────────┘
      │
      ├──► (70% success) ──► ┌───────────┐
      │                     │ Completed │  Task succeeded
      │                     └───────────┘
      │
      └──► (30% fail) ──► Retry logic ──► Max retries?
                              │
                              ├──► No  ──► ┌──────────────┐
                              │           │ Processing   │ (attempt again)
                              │           └──────────────┘
                              │
                              └──► Yes ──► ┌─────────┐
                                          │ Failed  │  Task failed after 3 retries
                                          └─────────┘
```

## 🔄 Retry Logic

- **Max Retries**: 3 attempts
- **Backoff Strategy**: Fixed 2-second delay between retries
- **Failure Detection**: Random 30% failure rate during processing
- **Idempotency**: Queue handles duplicate job prevention

### Retry Flow

```typescript
1. Attempt 1 → Fails → Wait 2s
2. Attempt 2 → Fails → Wait 2s
3. Attempt 3 → Fails → Wait 2s
4. Final Status: FAILED (no more retries)
```

## 🔐 Idempotency

Prevent duplicate task submissions using idempotency keys:

```bash
# Request with idempotency key
POST /tasks
{
  "type": "report-generation",
  "idempotencyKey": "unique-client-id-12345"
}

# Response (first call)
{
  "status": 201,
  "message": "Task created successfully",
  "data": { "id": "507f1f77bcf86cd799439011" }
}

# Subsequent calls with same key
{
  "status": 200,
  "message": "Task already exists (idempotent)",
  "data": { "id": "507f1f77bcf86cd799439011" }
}
```

**How it works:**
- Idempotency key is stored with each task (unique constraint)
- If duplicate key is submitted, returns existing task instead of creating new one
- Ensures safe retry of API requests without side effects

## 💾 Caching Strategy

**Cache Configuration:**
- **TTL**: 60 seconds
- **Keys Pattern**:
  - Single task: `task:{taskId}`
  - Tasks list: `tasks:list:{filter}`

**Cache Invalidation:**
- Task created → Invalidate `tasks:list:*`
- Task status changed → Invalidate `task:{taskId}` and `tasks:list:*`

**Benefits:**
- Reduced database queries
- Faster response times
- Consistent performance under load

## 🚀 API Endpoints

### Create Task
```bash
POST /tasks
Content-Type: application/json

{
  "type": "pdf-generation",
  "idempotencyKey": "optional-unique-key"
}

Response (201):
{
  "status": 201,
  "message": "Task created successfully",
  "data": { "id": "507f1f77bcf86cd799439011" }
}
```

### Get All Tasks
```bash
GET /tasks                          # All tasks
GET /tasks?status=pending           # Filter by status
GET /tasks?status=processing
GET /tasks?status=completed
GET /tasks?status=failed

Response (200):
{
  "status": 200,
  "message": "Tasks retrieved successfully",
  "data": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "type": "pdf-generation",
      "status": "completed",
      "attempts": 1,
      "result": { "message": "Task completed successfully" },
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ]
}
```

### Get Task by ID
```bash
GET /tasks/:id

Response (200):
{
  "status": 200,
  "message": "Task retrieved successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "type": "email-notification",
    "status": "processing",
    "attempts": 1,
    "result": null,
    "createdAt": "2024-01-15T10:30:00Z"
  }
}

Response (404):
{
  "statusCode": 404,
  "message": "Task with ID 507f1f77bcf86cd799439011 not found"
}
```

## 🔌 WebSocket Events

### Connection
```javascript
const socket = io('http://localhost:3000');

socket.on('connect', () => {
  console.log('Connected to server');
});
```

### Listen for Updates

```javascript
// Task status updated
socket.on('task:updated', (data) => {
  console.log('Task updated:', data);
  // {
  //   taskId: "507f1f77bcf86cd799439011",
  //   task: { ... task object ... },
  //   timestamp: "2024-01-15T10:30:05Z"
  // }
});

// Task completed
socket.on('task:completed', (data) => {
  console.log('Task completed:', data);
  // {
  //   taskId: "507f1f77bcf86cd799439011",
  //   result: { message: "Task completed successfully" },
  //   timestamp: "2024-01-15T10:30:05Z"
  // }
});

// Task failed
socket.on('task:failed', (data) => {
  console.log('Task failed:', data);
  // {
  //   taskId: "507f1f77bcf86cd799439011",
  //   error: "Max retries reached",
  //   timestamp: "2024-01-15T10:30:05Z"
  // }
});
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js 18+
- MongoDB 5.0+
- Redis 6.0+
- Docker & Docker Compose (optional)

### Local Development

```bash
# Clone repository
git clone <repository-url>
cd DPC_task

# Install dependencies
npm install

# Create .env file
cat > .env << EOF
PORT=3000
MONGO_URI=mongodb://localhost:27017/DPC_TASK
REDIS_HOST=localhost
REDIS_PORT=6379
LOG_LEVEL=info
EOF

# Start MongoDB
mongod

# Start Redis (in another terminal)
redis-server

# Start application
npm run start:dev

# Start queue worker (in another terminal)
npx ts-node src/queue/test.queue.ts
```

### Docker Setup

```bash
# Build and start with Docker Compose
docker-compose up -d

# Check logs
docker-compose logs -f app

# Stop services
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

## 🧪 Testing

### Manual Testing with cURL

```bash
# Create task
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{"type":"test-task"}'

# Get all tasks
curl http://localhost:3000/tasks

# Get task by ID
curl http://localhost:3000/tasks/507f1f77bcf86cd799439011

# Filter by status
curl "http://localhost:3000/tasks?status=completed"
```

### Postman Collection

Import `DPC_Task_API.postman_collection.json` into Postman for pre-configured requests.

## 🔍 Monitoring

### Logs
- Console: Real-time logs
- `logs/error.log`: Error-level logs
- `logs/combined.log`: All logs

### Redis Monitoring
```bash
# Connect to Redis CLI
redis-cli

# Monitor keys
KEYS *
KEYS task:*
KEYS tasks:list:*

# Get cache TTL
TTL task:507f1f77bcf86cd799439011
```

### MongoDB Monitoring
```bash
# Connect to MongoDB
mongosh

# Check tasks collection
db.tasks.find().pretty()

# Count by status
db.tasks.countDocuments({status: "completed"})
```

## 📊 Performance Considerations

| Component | Strategy |
|-----------|----------|
| **Database** | Indexed queries on status and createdAt |
| **Cache** | 60s TTL, pattern-based invalidation |
| **Queue** | BullMQ with connection pooling |
| **Concurrency** | NestJS handles 100+ concurrent connections |
| **Memory** | Worker processes isolated, auto cleanup |

## 🔒 Error Handling

- **Validation**: Class-validator for DTOs
- **Not Found**: 404 for missing tasks
- **Server Errors**: Caught and logged with stack traces
- **Graceful Shutdown**: SIGTERM/SIGINT handling

## 🚢 Deployment

### Production Checklist
- [ ] Environment variables configured
- [ ] MongoDB backup enabled
- [ ] Redis persistence configured
- [ ] Logs rotation setup
- [ ] Health check endpoints
- [ ] Monitoring/alerting configured
- [ ] Rate limiting enabled
- [ ] CORS configured properly

### Environment Variables

```env
# Application
PORT=3000
NODE_ENV=production
LOG_LEVEL=info

# Database
MONGO_URI=mongodb://user:pass@host:27017/DPC_TASK

# Cache
REDIS_HOST=localhost
REDIS_PORT=6379
```

## 📁 Project Structure

```
src/
├── app.controller.ts
├── app.module.ts
├── app.service.ts
├── main.ts
├── cache/
│   ├── cache.module.ts
│   └── cache.service.ts
├── common/
│   ├── common.module.ts
│   └── logger/
│       └── logger.service.ts
├── queue/
│   ├── queue.module.ts
│   ├── queue.service.ts
│   ├── queue.worker.ts
│   ├── redis.connection.ts
│   └── test.queue.ts
└── tasks/
    ├── task.schema.ts
    ├── tasks.controller.ts
    ├── tasks.gateway.ts
    ├── tasks.module.ts
    ├── tasks.service.ts
    └── dto/
        └── create-task.dto.ts
```

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing`)
5. Open Pull Request


For issues and questions, please open an issue on the repository.

