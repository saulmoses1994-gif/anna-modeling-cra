import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "./components/ui/sonner";
import { AuthProvider } from "./contexts/AuthContext";
import { LangProvider } from "./contexts/LangContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Landing from "./pages/Landing";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import AdminArticleList from "./pages/AdminArticleList";
import AdminArticleEditor from "./pages/AdminArticleEditor";
import BlogList from "./pages/BlogList";
import BlogArticle from "./pages/BlogArticle";

export default function App() {
  return (
    <HelmetProvider>
      <LangProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/blog" element={<BlogList lang="de" />} />
              <Route path="/blog/:slug" element={<BlogArticle lang="de" />} />
              <Route path="/en/blog" element={<BlogList lang="en" />} />
              <Route path="/en/blog/:slug" element={<BlogArticle lang="en" />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/articles"
                element={
                  <ProtectedRoute>
                    <AdminArticleList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/articles/:id"
                element={
                  <ProtectedRoute>
                    <AdminArticleEditor />
                  </ProtectedRoute>
                }
              />
            </Routes>
            <Toaster richColors position="top-right" />
          </BrowserRouter>
        </AuthProvider>
      </LangProvider>
    </HelmetProvider>
  );
}
