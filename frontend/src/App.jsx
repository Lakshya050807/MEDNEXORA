import AppRoutes from './routes/AppRoutes.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { LaunchStatusProvider } from './context/LaunchStatusContext.jsx';

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <LaunchStatusProvider>
          <AppRoutes />
        </LaunchStatusProvider>
      </CartProvider>
    </AuthProvider>
  );
}

