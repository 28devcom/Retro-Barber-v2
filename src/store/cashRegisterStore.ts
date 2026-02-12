import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toast } from 'sonner';

export type CashMovementType = 'opening' | 'closing' | 'income' | 'expense' | 'withdrawal' | 'supply';

export interface CashMovement {
  id: string;
  type: CashMovementType;
  amount: number;
  description: string;
  category?: string;
  paymentMethod?: 'cash' | 'card' | 'pix';
  createdAt: string;
  createdBy: string;
}

export interface CashRegister {
  isOpen: boolean;
  openedAt: string | null;
  openedBy: string | null;
  initialAmount: number;
  currentBalance: number;
  totalIncome: number;
  totalExpense: number;
  totalWithdrawals: number;
  totalSupplies: number;
  movements: CashMovement[];
}

interface CashRegisterState extends CashRegister {
  openCashRegister: (initialAmount: number, openedBy: string) => void;
  closeCashRegister: (finalAmount: number, closedBy: string) => void;
  addMovement: (movement: Omit<CashMovement, 'id' | 'createdAt'>) => void;
  withdraw: (amount: number, reason: string, createdBy: string) => void;
  supply: (amount: number, reason: string, createdBy: string) => void;
  getTodaySummary: () => {
    totalSales: number;
    totalCash: number;
    totalCard: number;
    totalPix: number;
    totalExpenses: number;
    netTotal: number;
  };
}

export const useCashRegisterStore = create<CashRegisterState>()(
  persist(
    (set, get) => ({
      isOpen: false,
      openedAt: null,
      openedBy: null,
      initialAmount: 0,
      currentBalance: 0,
      totalIncome: 0,
      totalExpense: 0,
      totalWithdrawals: 0,
      totalSupplies: 0,
      movements: [],

      openCashRegister: (initialAmount, openedBy) => {
        const openingMovement: CashMovement = {
          id: Math.random().toString(36).substr(2, 9),
          type: 'opening',
          amount: initialAmount,
          description: 'Abertura de caixa',
          createdAt: new Date().toISOString(),
          createdBy: openedBy,
        };

        set({
          isOpen: true,
          openedAt: new Date().toISOString(),
          openedBy,
          initialAmount,
          currentBalance: initialAmount,
          totalIncome: 0,
          totalExpense: 0,
          totalWithdrawals: 0,
          totalSupplies: 0,
          movements: [openingMovement],
        });

        toast.success('Caixa aberto com sucesso!');
      },

      closeCashRegister: (finalAmount, closedBy) => {
        const state = get();
        const expectedBalance = state.currentBalance;
        const difference = finalAmount - expectedBalance;

        const closingMovement: CashMovement = {
          id: Math.random().toString(36).substr(2, 9),
          type: 'closing',
          amount: finalAmount,
          description: `Fechamento de caixa. Diferença: ${difference >= 0 ? '+' : ''}R$ ${difference.toFixed(2)}`,
          createdAt: new Date().toISOString(),
          createdBy: closedBy,
        };

        set((state) => ({
          isOpen: false,
          movements: [...state.movements, closingMovement],
        }));

        if (Math.abs(difference) > 5) {
          toast.warning(`Diferença no fechamento: R$ ${difference.toFixed(2)}`);
        } else {
          toast.success('Caixa fechado com sucesso!');
        }
      },

      addMovement: (movement) => {
        const state = get();
        if (!state.isOpen) {
          toast.error('Caixa está fechado!');
          return;
        }

        const newMovement: CashMovement = {
          ...movement,
          id: Math.random().toString(36).substr(2, 9),
          createdAt: new Date().toISOString(),
        };

        set((state) => {
          let newBalance = state.currentBalance;
          let newIncome = state.totalIncome;
          let newExpense = state.totalExpense;

          if (movement.type === 'income') {
            newBalance += movement.amount;
            newIncome += movement.amount;
          } else if (movement.type === 'expense') {
            newBalance -= movement.amount;
            newExpense += movement.amount;
          }

          return {
            movements: [...state.movements, newMovement],
            currentBalance: newBalance,
            totalIncome: newIncome,
            totalExpense: newExpense,
          };
        });
      },

      withdraw: (amount, reason, createdBy) => {
        const state = get();
        if (!state.isOpen) {
          toast.error('Caixa está fechado!');
          return;
        }

        if (amount > state.currentBalance) {
          toast.error('Saldo insuficiente para retirada!');
          return;
        }

        const withdrawal: CashMovement = {
          id: Math.random().toString(36).substr(2, 9),
          type: 'withdrawal',
          amount: -amount,
          description: `Sangria: ${reason}`,
          createdAt: new Date().toISOString(),
          createdBy,
        };

        set((state) => ({
          movements: [...state.movements, withdrawal],
          currentBalance: state.currentBalance - amount,
          totalWithdrawals: state.totalWithdrawals + amount,
        }));

        toast.success(`Retirada de R$ ${amount.toFixed(2)} registrada`);
      },

      supply: (amount, reason, createdBy) => {
        const state = get();
        if (!state.isOpen) {
          toast.error('Caixa está fechado!');
          return;
        }

        const supply: CashMovement = {
          id: Math.random().toString(36).substr(2, 9),
          type: 'supply',
          amount,
          description: `Suprimento: ${reason}`,
          createdAt: new Date().toISOString(),
          createdBy,
        };

        set((state) => ({
          movements: [...state.movements, supply],
          currentBalance: state.currentBalance + amount,
          totalSupplies: state.totalSupplies + amount,
        }));

        toast.success(`Suprimento de R$ ${amount.toFixed(2)} registrado`);
      },

      getTodaySummary: () => {
        const state = get();
        const today = new Date().toISOString().split('T')[0];
        
        const todayMovements = state.movements.filter(
          m => m.createdAt.startsWith(today) && (m.type === 'income' || m.type === 'expense')
        );

        const totalSales = todayMovements
          .filter(m => m.type === 'income')
          .reduce((acc, m) => acc + m.amount, 0);

        const totalCash = todayMovements
          .filter(m => m.type === 'income' && m.paymentMethod === 'cash')
          .reduce((acc, m) => acc + m.amount, 0);

        const totalCard = todayMovements
          .filter(m => m.type === 'income' && m.paymentMethod === 'card')
          .reduce((acc, m) => acc + m.amount, 0);

        const totalPix = todayMovements
          .filter(m => m.type === 'income' && m.paymentMethod === 'pix')
          .reduce((acc, m) => acc + m.amount, 0);

        const totalExpenses = todayMovements
          .filter(m => m.type === 'expense')
          .reduce((acc, m) => acc + Math.abs(m.amount), 0);

        return {
          totalSales,
          totalCash,
          totalCard,
          totalPix,
          totalExpenses,
          netTotal: totalSales - totalExpenses,
        };
      },
    }),
    {
      name: 'cash-register-storage',
    }
  )
);
