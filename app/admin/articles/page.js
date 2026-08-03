"use client";
import AdminArticleList from "@/src/pages/AdminArticleList";
import ProtectedRoute from "@/src/components/ProtectedRoute";
export default function Page() { return (<ProtectedRoute><AdminArticleList /></ProtectedRoute>); }
