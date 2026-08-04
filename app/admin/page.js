"use client";
import AdminDashboard from "@/src/views/AdminDashboard";
import ProtectedRoute from "@/src/components/ProtectedRoute";
export default function Page() { return (<ProtectedRoute><AdminDashboard /></ProtectedRoute>); }
