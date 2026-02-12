import { AlertCircle, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
}

/**
 * Reusable Error State component for AI screens
 * Displays a card with error icon, message and retry button
 */
export function ErrorState({
  message,
  onRetry,
  isRetrying = false,
}: ErrorStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-12 text-center"
    >
      <div className="w-16 h-16 rounded-xl bg-red-500/10 border border-red-500/50 flex items-center justify-center mb-4">
        <AlertCircle className="w-8 h-8 text-red-400" />
      </div>
      <h3 className="text-white text-lg font-medium mb-2">{message}</h3>
      <p className="text-white/60 text-sm mb-6">
        Ocorreu um erro ao carregar os dados. Tente novamente.
      </p>
      {onRetry && (
        <Button
          onClick={onRetry}
          disabled={isRetrying}
          variant="outline"
          className="border-red-500/50 text-red-400 hover:bg-red-500/10"
        >
          {isRetrying ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2" />
          )}
          Tentar novamente
        </Button>
      )}
    </motion.div>
  );
}
