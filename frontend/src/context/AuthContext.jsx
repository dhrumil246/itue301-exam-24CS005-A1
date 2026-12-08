import { createContext, useContext, useState } from 'react';

const EMPTY = { customer: null, token: null, role: null };
const AuthContext = createContext(null);

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem('auth')) || EMPTY;
  } catch {
    return EMPTY;
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadSaved); // { customer, token, role }

  const login = (customer, token) => {
    const next = { customer, token, role: customer.role };
    localStorage.setItem('auth', JSON.stringify(next)); // survives a page refresh
    setAuth(next);
  };

  const logout = () => {
    localStorage.removeItem('auth');
    setAuth(EMPTY);
  };

  return <AuthContext.Provider value={{ ...auth, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
