export class CreateTaskDto {
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  dueDate?: string; // ISO Date String
  assigneeId?: string;
  projectId?: string;
  shootId?: string;
}

export class UpdateTaskDto {
    title?: string;
    description?: string;
    status?: string;
    priority?: string; // LOW, MEDIUM, HIGH
    dueDate?: string;
    assigneeId?: string;
}
