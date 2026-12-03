export interface TransferCompletedEvent {
  eventId: string;

  eventType: 'transfer.completed';

  payload: {
    transferId: string;
    senderId: string;
    receiverId: string;
    amount: number;
    currency: string;
    completedAt: string;
  };
}
