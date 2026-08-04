"use client";
import AdminArticleList from "@/src/views/AdminArticleList";
import ProtectedRoute from "@/src/components/ProtectedRoute";
export default function Page() { return (<ProtectedRoute><AdminArticleList /></ProtectedRoute>); }
