import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, Client, Barber } from '@/types';

interface AuthState {
  user: User | Client | Barber | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (data: { name: string; email: string; phone: string; password: string }) => Promise<boolean>;
  logout: () => void;
  updateUser: (userData: Partial<User>) => void;
}

// Mock users for demonstration
const mockUsers = [
  {
    id: '1',
    name: 'Administrador',
    email: 'admin@elegance.com',
    password: 'admin123',
    phone: '(11) 99999-9999',
    role: 'admin' as const,
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop',
  },
  {
    id: '2',
    name: 'João Silva',
    email: 'joao@email.com',
    password: '123456',
    phone: '(11) 98888-8888',
    role: 'client' as const,
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop',
    loyaltyPoints: 850,
    loyaltyLevel: 'gold' as const,
    totalVisits: 24,
  },
  {
    id: '3',
    name: 'Carlos Mendes',
    email: 'carlos@elegance.com',
    password: 'barber123',
    phone: '(11) 97777-7777',
    role: 'barber' as const,
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop',
    specialties: ['Corte Clássico', 'Barba'],
    rating: 4.9,
    totalReviews: 156,
    experienceYears: 8,
  },
];

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const user = mockUsers.find(
          u => u.email === email && u.password === password
        );
        
        if (user) {
          const { password: _, ...userWithoutPassword } = user;
          set({ 
            user: userWithoutPassword as User, 
            isAuthenticated: true,
            isLoading: false 
          });
          return true;
        }
        
        set({ isLoading: false });
        return false;
      },

      register: async (data) => {
        set({ isLoading: true });
        
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const newUser: Client = {
          id: Math.random().toString(36).substr(2, 9),
          name: data.name,
          email: data.email,
          phone: data.phone,
          role: 'client',
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.name}`,
          loyaltyPoints: 0,
          loyaltyLevel: 'bronze',
          totalVisits: 0,
          createdAt: new Date().toISOString(),
        };
        
        set({ 
          user: newUser, 
          isAuthenticated: true,
          isLoading: false 
        });
        return true;
      },

      logout: () => {
        set({ 
          user: null, 
          isAuthenticated: false 
        });
      },

      updateUser: (userData) => {
        const { user } = get();
        if (user) {
          set({ 
            user: { ...user, ...userData } 
          });
        }
      },
    }),
    {
      name: 'auth-storage',
    }
  )
);
