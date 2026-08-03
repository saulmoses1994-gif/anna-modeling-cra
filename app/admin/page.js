"use client";
import AdminDashboard from "@/src/pages/AdminDashboard";
import ProtectedRoute from "@/src/components/ProtectedRoute";
export default function Page() { return (<ProtectedRoute><AdminDashboard /></ProtectedRoute>); }
