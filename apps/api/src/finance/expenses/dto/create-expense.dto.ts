
export class CreateExpenseDto {
    category: string;
    amount: number;
    description?: string;
    date: string; // ISO date
    projectId?: string;
    receiptUrl?: string;
}
