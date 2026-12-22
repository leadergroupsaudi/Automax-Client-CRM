import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import { useLicenseInfo } from "../../hooks/useLicense";
import { isHiddenModulePath } from "../../constants/hiddenModules";

export const ProtectedRoute: React.FC = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { pathname } = useLocation();

  // Fetch license info on mount for all authenticated users.
  // This populates the global license store used by sidebar gating and feature checks.
  useLicenseInfo();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // A hidden module cannot be reached by typing its URL either. This guard is
  // GLOBAL on purpose: leaving a module out of the navigation hides it from
  // people who browse and from nobody else, and these routes still render a
  // whole government case-management UI against a CRM database. It sits here
  // rather than in each layout because every one of those routes is already
  // behind ProtectedRoute, so this is the one place none of them can miss.
  //
  // It is NOT a permission check and must never be read as one: the modules
  // are hidden because they are not this product, and the server is what
  // decides what a user may actually see.
  if (isHiddenModulePath(pathname)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};
