import React, { createContext, useContext, useMemo, useRef } from "react";

type LoginPromptContextValue = {
  /** Mở màn đăng nhập toàn màn (giống nút đăng nhập trên Trang chủ). */
  requestLogin: () => void;
};

const LoginPromptContext = createContext<LoginPromptContextValue | undefined>(undefined);

export function LoginPromptProvider({
  requestLogin,
  children,
}: {
  requestLogin: () => void;
  children: React.ReactNode;
}) {
  const requestLoginRef = useRef(requestLogin);
  requestLoginRef.current = requestLogin;
  const value = useMemo(
    () => ({
      requestLogin: () => {
        requestLoginRef.current();
      },
    }),
    [],
  );
  return <LoginPromptContext.Provider value={value}>{children}</LoginPromptContext.Provider>;
}

export function useLoginPrompt(): LoginPromptContextValue {
  const ctx = useContext(LoginPromptContext);
  if (!ctx) {
    throw new Error("useLoginPrompt must be used within LoginPromptProvider");
  }
  return ctx;
}
