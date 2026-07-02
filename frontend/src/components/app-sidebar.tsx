import {
    CaretUpDownIcon,
    ChatIcon,
    FingerprintIcon,
    MoonIcon,
    PlusIcon,
    SignInIcon,
    SignOutIcon,
    SunIcon,
    TrashIcon,
    XIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "@/components/ui/sidebar";
import { authClient } from "@/lib/auth";
import { eden } from "@/lib/eden";
import { useTheme } from "@/lib/theme";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { BookOpen, FileText, Info, MessageSquare, Microscope } from "lucide-react";
import type { AIModel } from "../../../backend/src/modules/ai/model";

function getInitials(
  name: string | null | undefined,
  email: string | null | undefined
): string {
  if (name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  if (email) {
    return email.slice(0, 2).toUpperCase();
  }
  return "U";
}

export function AppSidebar() {
  const { data } = authClient.useSession();
  const { isMobile } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const chatsQuery = useQuery({
    queryKey: ["chats"],
    queryFn: async () => {
      if (!data?.session) return [];
      const res = await eden.chats.get();
      if (res.error) throw new Error("Failed to fetch chats");
      return res.data;
    },
    enabled: !!data?.session,
  });

  const deleteChatMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await eden.chats({ id }).delete();
      if (res.error) {
        throw new Error("Failed to delete chat");
      }
      return res.data;
    },
    onMutate: async (value, context) => {
      await context.client.cancelQueries({ queryKey: ["chats"] });
      const previousData = context.client.getQueryData(["chats"]);
      context.client.setQueryData(["chats"], (old: AIModel.ChatSelect[]) => {
        return old.filter((oldChat) => oldChat.id !== value);
      });
      if (pathname === `/chat/${value}`) {
        navigate({
          to: "/",
        });
      }
      return { previousData };
    },
    onError: (_error, _value, onMutateResult, context) => {
      if (onMutateResult) {
        context.client.setQueryData(["chats"], onMutateResult.previousData);
      }
    },
    onSettled: async (_data, _error, _variables, _onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: ["chats"] });
      setDeletingChatId(null);
    },
  });

  const handleSignOut = async () => {
    await authClient.signOut();
    chatsQuery.refetch();
    navigate({
      to: "/",
    });
  };

  const chats =
    chatsQuery.data?.map((chat) => ({
      id: chat.id,
      title: chat.title,
      url: `/chat/${chat.id}`,
      icon: ChatIcon,
    })) ?? [];

  return (
    <Sidebar>
      {/* Header with title */}
      <SidebarHeader className="border-b">
        <Link to="/about" className="flex items-center gap-2 px-2 py-1">
          <FingerprintIcon className="size-6" />
          <span className="text-lg font-semibold tracking-tight">Dr. SIEM</span>
        </Link>
      </SidebarHeader>
      {/* New Chat Button */}
        <div className="p-2">
          <Button
            asChild
            variant="outline"
            className="w-full justify-start gap-2 shadow-none mt-2"
          >
            <Link to="/">
              <PlusIcon className="size-4" />
              <span>New Chat</span>
            </Link>
          </Button>
        </div>


      {/* Chat History */}
      <SidebarContent >
          <SidebarGroup className="pt-0">
            <SidebarGroupLabel>Chat History</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                  {chats && chats.length > 0 ? (
                    chats.map((chat) => (
                      <SidebarMenuItem key={chat.id}>
                        <SidebarMenuButton asChild className="pr-1">
                          <Link
                            to={chat.url}
                            className="flex items-center gap-2"
                          >
                            <chat.icon className="shrink-0" />
                            <span className="truncate flex-1">
                              {chat.title}
                            </span>
                            <div className="action-buttons flex items-center shrink-0 justify-end">
                              {deletingChatId === chat.id ? (
                                <div className="flex items-center gap-1.5 justify-end">
                                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                                    Are you sure?
                                  </span>
                                  <div className="flex items-center gap-0.5">
                                    <Button
                                      size="icon-xs"
                                      variant="ghost"
                                      className="size-5"
                                      disabled={deleteChatMutation.isPending}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        deleteChatMutation.mutate(chat.id);
                                      }}
                                    >
                                      <TrashIcon className="size-3.5 text-destructive" />
                                    </Button>
                                    <Button
                                      size="icon-xs"
                                      variant="ghost"
                                      className="size-5"
                                      disabled={deleteChatMutation.isPending}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setDeletingChatId(null);
                                      }}
                                    >
                                      <XIcon className="size-3.5" />
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  className="shrink-0 size-5 hover:text-destructive hover:bg-transparent opacity-0 group-hover/menu-item:opacity-100 transition-opacity duration-100"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setDeletingChatId(chat.id);
                                  }}
                                >
                                  <TrashIcon className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))
                  ) : (
                    <div className="px-2 py-4 text-sm text-muted-foreground text-center">
                      No chats yet
                    </div>
                  )
                }
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
      </SidebarContent>

      {/* Auth Footer */}
      <SidebarFooter>
        {/* Dark mode toggle */}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={toggleTheme} className="gap-3">
              {theme === "dark" ? (
                <SunIcon className="size-4" />
              ) : (
                <MoonIcon className="size-4" />
              )}
              <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {data?.session && data?.user ? (
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton
                    size="lg"
                    className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                  >
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage
                        src={data.user.image ?? undefined}
                        alt={data.user.name ?? "User"}
                      />
                      <AvatarFallback className="rounded-lg">
                        {getInitials(data.user.name, data.user.email)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">
                        {data.user.name || "User"}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {data.user.email}
                      </span>
                    </div>
                    <CaretUpDownIcon className="ml-auto size-4" />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                  side={isMobile ? "bottom" : "right"}
                  align="end"
                  sideOffset={4}
                >
                  <DropdownMenuLabel className="p-0 font-normal">
                    <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                      <Avatar className="h-8 w-8 rounded-lg">
                        <AvatarImage
                          src={data.user.image ?? undefined}
                          alt={data.user.name ?? "User"}
                        />
                        <AvatarFallback className="rounded-lg">
                          {getInitials(data.user.name, data.user.email)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="grid flex-1 text-left text-sm leading-tight">
                        <span className="truncate font-medium">
                          {data.user.name || "User"}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {data.user.email}
                        </span>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/">
                      <MessageSquare />
                      Open app
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/about">
                      <Info />
                      About
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/docs">
                      <BookOpen />
                      Docs
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/documents">
                      <FileText />
                      Documents
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/research">
                      <Microscope />
                      Research
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut}>
                    <SignOutIcon />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        ) : (
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild size="lg">
                <Link to="/login">
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-accent text-accent-foreground">
                      <SignInIcon className="size-4 " />
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">Sign In</span>
                    <span className="truncate text-xs text-muted-foreground">
                      Log in to your account
                    </span>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
