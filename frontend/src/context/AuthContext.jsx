import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { endpoints, getStoredAuth, storeAuth } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [user, setUser] = useState(() => getStoredAuth()?.user || null);
  const [loading, setLoading] = useState(false);

  const login = useCallback(async (username, password) => {
    const data = await endpoints.login(username, password);
    const next = {
      access: data.access,
      refresh: data.refresh,
      user: data.user,
    };
    storeAuth(next);
    setAuth(next);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (payload) => {
      await endpoints.register(payload);
      return login(payload.username, payload.password);
    },
    [login],
  );

  const logout = useCallback(() => {
    storeAuth(null);
    setAuth(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getStoredAuth()?.access) return null;
    setLoading(true);
    try {
      const profile = await endpoints.profile();
      setUser(profile);
      const stored = getStoredAuth();
      storeAuth({ ...stored, user: profile });
      setAuth({ ...stored, user: profile });
      return profile;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth?.access && !user) refreshUser().catch(() => logout());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isAdmin = Boolean(user?.is_admin);

  return (
    <AuthContext.Provider
      value={{
        user,
        auth,
        isAdmin,
        loading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
