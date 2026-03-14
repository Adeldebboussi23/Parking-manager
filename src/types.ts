export type Customer = {
  id: string;
  name: string;
  createdAt?: string;
};

export type Payment = {
  id: string;
  customerId: string;
  customerName?: string;
  amount: number;
  date: string;
  receiverId?: string;
  receiverName?: string;
};

export type Language = 'ar' | 'fr';
