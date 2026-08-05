
export class CreatePaymentDto {
    invoiceId: string;
    amount: number;
    method: string; // CASH, CARD, TRANSFER, OTHER
    reference?: string;
    date: string; // ISO date
}
