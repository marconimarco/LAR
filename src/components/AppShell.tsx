import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Footer } from './Footer';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export const AppShell: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#1f261e]">
      <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <div className="pt-16 lg:pl-64">
        <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1160px] flex-col justify-between px-4 py-8 sm:px-8">
          <div className="flex-1">
            <Outlet />
          </div>
          <Footer />
        </main>
      </div>
    </div>
  );
};
