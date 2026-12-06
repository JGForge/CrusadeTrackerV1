"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Profile } from "@/types/crusade";

interface ViewModeContextValue {
  profile: Profile | null;
  loading: boolean;
  isActualAdmin: boolean;
  effectiveAdmin: boolean;
  adminViewEnabled: boolean;
  setAdminViewEnabled: (val: boolean) => void;
  navCollapsed: boolean;
  setNavCollapsed: (val: boolean) => void;
}

const ViewModeContext = createContext<ViewModeContextValue>({
  profile: null,
  loading: true,
  isActualAdmin: false,
  effectiveAdmin: false,
  adminViewEnabled: true,
  setAdminViewEnabled: () => {},
  navCollapsed: false,
  setNavCollapsed: () => {},
});

export function ViewModeProvider({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminViewEnabled, setAdminViewState] = useState(true);
  const [navCollapsed, setNavCollapsedState] = useState(false);

  useEffect(() => {
    const savedAdminView = localStorage.getItem("armageddon_admin_view");
    if (savedAdminView !== null) setAdminViewState(savedAdminView === "true");

    const savedNav = localStorage.getItem("armageddon_nav_collapsed");
    if (savedNav !== null) setNavCollapsedState(savedNav === "true");

    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        if (data) setProfile(data as Profile);
      }
      setLoading(false);
    }
    loadProfile();
  }, [supabase]);

  const setAdminViewEnabled = (val: boolean) => {
    setAdminViewState(val);
    localStorage.setItem("armageddon_admin_view", String(val));
  };

  const setNavCollapsed = (val: boolean) => {
    setNavCollapsedState(val);
    localStorage.setItem("armageddon_nav_collapsed", String(val));
  };

  const isActualAdmin = Boolean(profile?.is_admin);
  const effectiveAdmin = isActualAdmin && adminViewEnabled;

  return (
    <ViewModeContext.Provider
      value={{
        profile,
        loading,
        isActualAdmin,
        effectiveAdmin,
        adminViewEnabled,
        setAdminViewEnabled,
        navCollapsed,
        setNavCollapsed,
      }}
    >
      {children}
    </ViewModeContext.Provider>
  );
}

export function useViewMode() {
  return useContext(ViewModeContext);
}
