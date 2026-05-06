import { WebSocketGateway, WebSocketServer, OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: { origin: '*' },
})
export class TasksGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  afterInit() {
    console.log('WebSocket ready');
  }

  handleConnection(client: Socket) {
    console.log(`Connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Disconnected: ${client.id}`);
  }

  taskUpdated(taskId: string, task: any) {
    this.server.emit('task:updated', { taskId, task });
  }

  taskCompleted(taskId: string, result: any) {
    this.server.emit('task:completed', { taskId, result });
  }

  taskFailed(taskId: string, error: string) {
    this.server.emit('task:failed', { taskId, error });
  }
}
