import { BRAND_IDENTITY, type UserRole } from '@universal-ai-learning/shared';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { BrandLogoPlaceholder } from './BrandLogoPlaceholder';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user } = useAuth();

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-screen bg-[#071B45] flex items-center justify-center p-6 text-center text-white">
        <div className="max-w-md rounded-2xl bg-[#102C5C] p-6 border border-[#C5D7FF]/20">
          <div className="mb-4 flex flex-col items-center gap-2">
            <BrandLogoPlaceholder size="md" />
            <div className="text-sm font-bold tracking-wide text-white">
              {BRAND_IDENTITY.brandMarkTitle}
            </div>
            <div className="text-xs text-[#C5D7FF]">
              {BRAND_IDENTITY.poweredByProduct}
            </div>
          </div>
          <h1 className="text-xl font-bold">Access Restricted</h1>
          <p className="mt-2 text-sm text-[#C5D7FF]">
            Administrative endpoints are restricted for anonymous learner devices.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
