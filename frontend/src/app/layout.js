import "./globals.css";
import AuthProvider from "@/components/auth/AuthProvider";
import { Toaster } from "react-hot-toast";

export const metadata = {
  title: "WorkForge — Plan. Collaborate. Deliver.",
  description: "A collaborative project management platform",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AuthProvider>
          {children}
        </AuthProvider>

        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "#1e293b",
              color: "#ffffff",
            },
          }}
        />
      </body>
    </html>
  );
}