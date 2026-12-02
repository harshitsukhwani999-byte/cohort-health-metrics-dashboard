import './App.css';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './components/LoginPage.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  const { user } = useAuth();
  return user ? <Dashboard /> : <LoginPage />;
}
