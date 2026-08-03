"use client";
/**
 * react-router-dom → Next.js App Router shim.
 * Lets the ported CRA components keep their original imports/API
 * without any code changes, e.g. <Link to="/foo">, useNavigate(),
 * useParams(), useSearchParams(), useLocation(), <Navigate to="…" />.
 */
import React, { useEffect, useMemo } from "react";
import NextLink from "next/link";
import {
  useRouter,
  usePathname,
  useParams as useNextParams,
  useSearchParams as useNextSearchParams,
} from "next/navigation";

export function Link({ to, href, replace, children, ...rest }) {
  const target = to ?? href ?? "#";
  return (
    <NextLink href={target} replace={replace} {...rest}>
      {children}
    </NextLink>
  );
}

export function useNavigate() {
  const router = useRouter();
  return function navigate(to, opts) {
    if (typeof to === "number") {
      // history back/forward not supported in App Router; just back()
      router.back();
      return;
    }
    if (opts && opts.replace) router.replace(to);
    else router.push(to);
  };
}

export function useParams() {
  return useNextParams() || {};
}

export function useSearchParams() {
  const sp = useNextSearchParams();
  // react-router returns [URLSearchParams, setSearchParams] — provide a no-op setter
  const setter = () => {};
  return [sp, setter];
}

export function useLocation() {
  const pathname = usePathname();
  const sp = useNextSearchParams();
  return useMemo(
    () => ({ pathname: pathname || "/", search: sp?.toString() ? `?${sp.toString()}` : "", hash: "" }),
    [pathname, sp]
  );
}

export function Navigate({ to, replace = false }) {
  const router = useRouter();
  useEffect(() => {
    if (replace) router.replace(to);
    else router.push(to);
  }, [to, replace, router]);
  return null;
}

// Not used but exports for safety
export function BrowserRouter({ children }) { return <>{children}</>; }
export function Routes({ children }) { return <>{children}</>; }
export function Route() { return null; }
