'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, LogOut, Menu, User } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ADMIN_MENU, filterMenuByPermission, hasAccessToPath, type AdminMenuItem } from '@/config/admin-menu';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

function getUserPermissions(): string[] {
  try {
    const userStr = localStorage.getItem('user');
    if (!userStr) return [];
    return JSON.parse(userStr).permissions || [];
  } catch {
    return [];
  }
}

function getUserName(): string {
  try {
    const userStr = localStorage.getItem('user');
    if (!userStr) return 'Хэрэглэгч';
    const user = JSON.parse(userStr);
    return user.username || user.name || 'Хэрэглэгч';
  } catch {
    return 'Хэрэглэгч';
  }
}

function navActive(pathname: string, key: string) {
  return pathname === key || (key !== '/admin' && pathname.startsWith(`${key}/`));
}

function HeaderNavLink({ item, pathname }: { item: AdminMenuItem; pathname: string }) {
  const Icon = item.icon;
  const active = navActive(pathname, item.key);
  return (
    <Link
      href={item.key}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium sm:text-sm',
        active
          ? 'bg-neon/10 text-neon'
          : 'text-muted-foreground hover:bg-neon/10 hover:text-foreground',
      )}
    >
      {Icon ? <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : null}
      <span className="whitespace-nowrap">{item.label}</span>
    </Link>
  );
}

function HeaderNavGroup({ item, pathname }: { item: AdminMenuItem; pathname: string }) {
  const Icon = item.icon;
  const childActive = item.children?.some((c) => navActive(pathname, c.key));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            'h-8 shrink-0 gap-1 px-2.5 text-xs sm:text-sm',
            childActive && 'bg-primary/15 text-primary',
          )}
        >
          {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
          {item.label}
          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-[70vh] overflow-y-auto">
        {item.children?.map((child) => (
          <DropdownMenuItem key={child.key} asChild>
            <Link href={child.key} className={navActive(pathname, child.key) ? 'text-primary' : ''}>
              {child.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileNav({ menu, pathname }: { menu: AdminMenuItem[]; pathname: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="h-8 w-8 lg:hidden">
          <Menu className="h-4 w-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-64 p-0">
        <SheetHeader className="border-b border-border px-4 py-3">
          <SheetTitle className="text-primary">1018</SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-0.5 p-2">
          {menu.flatMap((item) =>
            item.children?.length
              ? item.children.map((child) => (
                  <Link
                    key={child.key}
                    href={child.key}
                    className={cn(
                      'rounded-md px-3 py-2 text-sm',
                      navActive(pathname, child.key) ? 'bg-primary/15 text-primary' : 'hover:bg-accent',
                    )}
                  >
                    {child.label}
                  </Link>
                ))
              : [
                  <Link
                    key={item.key}
                    href={item.key}
                    className={cn(
                      'rounded-md px-3 py-2 text-sm',
                      navActive(pathname, item.key) ? 'bg-primary/15 text-primary' : 'hover:bg-accent',
                    )}
                  >
                    {item.label}
                  </Link>,
                ],
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState<AdminMenuItem[]>([]);
  const [userName, setUserName] = useState('Хэрэглэгч');
  const [perms, setPerms] = useState<string[]>([]);
  const [logoutOpen, setLogoutOpen] = useState(false);

  useEffect(() => {
    const p = getUserPermissions();
    setPerms(p);
    setUserName(getUserName());
    setMenu(filterMenuByPermission(ADMIN_MENU, p));
  }, []);

  useEffect(() => {
    if (perms.length === 0) return;
    if (pathname.startsWith('/admin') && !hasAccessToPath(pathname, ADMIN_MENU, perms)) {
      toast.error('Танд энэ хуудас руу хандах эрх байхгүй!');
      router.push('/admin');
    }
  }, [pathname, perms, router]);

  const logout = () => {
    const savedTheme = localStorage.getItem('finance-theme');
    localStorage.clear();
    if (savedTheme === 'light' || savedTheme === 'dark') {
      localStorage.setItem('finance-theme', savedTheme);
    }
    toast.success('Амжилттай гарлаа');
    window.location.href = '/';
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="flex h-11 items-center gap-2 px-3 sm:px-4">
          <MobileNav menu={menu} pathname={pathname} />
          <Link href="/admin" className="shrink-0 text-sm font-bold tracking-wide text-primary sm:text-base">
            1018
          </Link>
          <nav className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto lg:flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {menu.map((item) =>
              item.children?.length ? (
                <HeaderNavGroup key={item.key} item={item} pathname={pathname} />
              ) : (
                <HeaderNavLink key={item.key} item={item} pathname={pathname} />
              ),
            )}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 border-border/60 bg-card px-2 hover:bg-muted"
                >
                  <User className="h-3.5 w-3.5" />
                  <span className="hidden max-w-[100px] truncate sm:inline">{userName}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                  {userName}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => setLogoutOpen(true)}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Гарах
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="admin-content flex min-h-0 flex-1 flex-col px-3 py-3 sm:px-4 sm:py-4 md:px-6">
        {children}
      </main>

      <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Гарах уу?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Та системээс гарахдаа итгэлтэй байна уу?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogoutOpen(false)}>
              Үгүй
            </Button>
            <Button variant="destructive" onClick={logout}>
              Тийм, гарах
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}