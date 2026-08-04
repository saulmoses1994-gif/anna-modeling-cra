"use client";
import AdminArticleEditor from "@/src/views/AdminArticleEditor";
import ProtectedRoute from "@/src/components/ProtectedRoute";
export default function Page() { return (<ProtectedRoute><AdminArticleEditor /></ProtectedRoute>); }
