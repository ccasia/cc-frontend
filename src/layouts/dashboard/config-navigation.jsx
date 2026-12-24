/* eslint-disable */
import { enqueueSnackbar } from 'notistack';
import { useMemo, useState, useEffect } from 'react';

import {
  Gem,
  Map,
  Users,
  Boxes,
  FileText,
  BarChart3,
  Megaphone,
  MapPinned,
  Sparkles,
  UserSearch,
  SearchCode,
  UserCog,
  ShieldCheck,
  Layers,
  Receipt,
  Notebook,
  MessageSquareText,
  Star,
  Smartphone,
  ScanText,
  BrainCircuit,
  HelpCircle,
  Settings,
  LayoutGrid,
  CircleDot,
} from 'lucide-react';

import { paths } from 'src/routes/paths';

import { useAuthContext } from 'src/auth/hooks';
import useSocketContext from 'src/socket/hooks/useSocketContext';
import { useUnreadMessageCount } from 'src/context/UnreadMessageCountContext';

import Iconify from 'src/components/iconify';
import SvgColor from 'src/components/svg-color';

// ----------------------------------------------------------------------

const icon = (name) => (
  <SvgColor
    src={`/assets/icons/navbar/${name}.svg`}
    sx={{
      width: name === 'ic_overview' ? 20 : 24,
      height: name === 'ic_overview' ? 20 : 24,
    }}
  />
);

const ICONS = {
  job: icon('ic_job'),
  blog: icon('ic_blog'),
  chat: icon('ic_chat_new'),
  mail: icon('ic_mail'),
  user: icon('ic_user'),
  file: icon('ic_file'),
  lock: icon('ic_lock'),
  tour: icon('ic_tour'),
  order: icon('ic_order'),
  label: icon('ic_label'),
  blank: icon('ic_blank'),
  kanban: icon('ic_kanban'),
  folder: icon('ic_folder'),
  banking: icon('ic_banking'),
  booking: icon('ic_booking'),
  invoice: icon('ic_invoice_new'),
  product: icon('ic_product'),
  calendar: icon('ic_calendar_new'),
  disabled: icon('ic_disabled'),
  external: icon('ic_external'),
  menuItem: icon('ic_menu_item'),
  ecommerce: icon('ic_ecommerce'),
  analytics: icon('ic_analytics'),
  dashboard: icon('ic_dashboard'),
  overview: icon('ic_overview'),
  discover: icon('ic_discover'),
  mycampaigns: icon('ic_mycampaigns'),
  mytasks: icon('ic_mytasks'),
  mediakit: icon('ic_mediakit'),
  settings: icon('ic_settings'),
  report: icon('ic_fund'),
  admin: icon('ic_admins'),
  creator: icon('ic_creators'),
  clients: icon('ic_clients'),
  roles: icon('ic_roles'),
};

const lucide = (Icon) => <Icon size={22} strokeWidth={1.75} />;

// ----------------------------------------------------------------------

export function useNavData() {
  const { user } = useAuthContext();

  const needsPhoneNumber = user?.role === 'creator' && !user?.phoneNumber;

  const { socket } = useSocketContext();
  const unreadMessageCount = useUnreadMessageCount();

  useEffect(() => {
    socket?.on('messageCount', (data) => {
      enqueueSnackbar(`${data.count + 1} new messages from ${data.name}.`, {
        anchorOrigin: {
          vertical: 'top',
          horizontal: 'left',
        },
      });
    });

    return () => {
      socket?.off('messageCount');
    };
  }, [socket]);

  const adminNavigations = useMemo(
    () => [
      // ── WORKSPACE ──
      {
        subheader: 'Workspace',
        items: [
          {
            title: 'Overview',
            path: paths.dashboard.root,
            icon: lucide(LayoutGrid),
            roles: ['superadmin', 'CSM', 'Growth', 'BD', 'CSL', 'sales_and_marketing'],
          },
          {
            title: 'Dashboard',
            path: paths.dashboard.client,
            icon: ICONS.mycampaigns,
            roles: ['client'],
          },
          {
            roles: ['superadmin', 'CSL', 'sales_and_marketing'],
            title: 'Analytics',
            path: paths.dashboard.analytics,
            icon: lucide(BarChart3),
          },
          {
            roles: ['superadmin', 'CSM', 'Growth', 'BD', 'CSL', 'sales_and_marketing'],
            title: 'Campaigns',
            path: paths.dashboard.campaign.view,
            icon: lucide(Megaphone),
          },
          {
            roles: ['superadmin', 'BD', 'god', 'sales_and_marketing', 'CSL', 'CSM'],
            title: 'Draft Briefs',
            path: paths.dashboard.campaign.briefs,
            icon: lucide(Notebook),
          },
        ],
      },

      // ── PEOPLE ──
      {
        subheader: 'People',
        items: [
          {
            roles: ['superadmin', 'CSM', 'god', 'CSL', 'sales_and_marketing'],
            title: 'Clients',
            path: paths.dashboard.company.discover,
            icon: lucide(Gem),
          },
          {
            roles: ['superadmin', 'CSM', 'sales_and_marketing', 'CSL'],
            title: 'Creators',
            path: paths.dashboard.creator.list,
            icon: lucide(Users),
            children: [
              {
                title: 'List',
                path: paths.dashboard.creator.list,
              },
              {
                title: 'Media Kits',
                path: paths.dashboard.creator.mediaKitLists,
              },
            ],
          },
          {
            roles: ['superadmin', 'CSM'],
            title: 'Admin',
            path: paths.dashboard.admins,
            icon: lucide(UserCog),
          },
        ],
      },

      // ── TOOLS ──
      {
        subheader: 'Tools',
        items: [
          {
            roles: ['superadmin', 'CSM', 'god', 'sales_and_marketing', 'CSL'],
            title: 'Discovery',
            path: paths.dashboard.discoveryTool.root,
            icon: lucide(UserSearch),
          },
          {
            roles: ['superadmin', 'CSM', 'god', 'sales_and_marketing', 'CSL'],
            title: 'Sourcing',
            path: paths.dashboard.sourcingTool.root,
            icon: lucide(SearchCode),
          },
          {
            roles: ['superadmin', 'client'],
            title: 'Reports',
            path: paths.dashboard.report.root,
            icon: lucide(FileText),
          },
        ],
      },

      // ── PLATFORM ──
      {
        subheader: 'Platform',
        items: [
          {
            roles: ['superadmin', 'god'],
            title: 'Packages',
            path: paths.dashboard.packages.root,
            icon: lucide(Boxes),
          },
          {
            roles: ['superadmin', 'god', 'sales_and_marketing'],
            title: 'Credit Tiers',
            path: paths.dashboard.creditTier.root,
            icon: lucide(Layers),
          },
          {
            roles: ['superadmin', 'god'],
            title: 'Roles',
            path: paths.dashboard.roles.root,
            icon: lucide(ShieldCheck),
          },
          {
            roles: ['superadmin', 'god'],
            title: 'Invoices',
            path: paths.dashboard.finance.invoice,
            icon: lucide(Receipt),
          },
        ],
      },

      // ── SYSTEM (collapsed by default) ──
      {
        subheader: 'System',
        defaultCollapsed: true,
        items: [
          {
            roles: ['superadmin', 'god', 'sales_and_marketing'],
            title: 'Videos of the Month',
            path: paths.dashboard.videoOfTheMonth.root,
            icon: lucide(Star),
          },
          {
            roles: ['superadmin'],
            title: 'Find Cipta',
            path: paths.dashboard.treasureHunts.root,
            icon: lucide(MapPinned),
          },
          {
            roles: ['superadmin', 'god'],
            title: 'Feedback',
            path: paths.dashboard.feedback.root,
            icon: lucide(MessageSquareText),
          },
          {
            roles: ['superadmin'],
            title: 'Release Notes',
            path: paths.dashboard.releaseNotes.root,
            icon: lucide(Sparkles),
          },
          {
            roles: ['superadmin'],
            title: 'App Versions',
            path: paths.dashboard.appVersions.root,
            icon: lucide(Smartphone),
          },
          {
            roles: ['superadmin', 'god'],
            title: 'AI Reports',
            path: paths.dashboard.reportAi.root,
            icon: lucide(BrainCircuit),
          },
          {
            roles: ['superadmin', 'god'],
            title: 'OCR Testing',
            path: paths.dashboard.insightOcr.root,
            icon: lucide(ScanText),
          },
        ],
      },
    ],
    [unreadMessageCount]
  );

  const creatorNavigations = useMemo(
    () => [
      {
        items: [
          {
            title: (
              <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
                Overview
              </span>
            ),
            path: paths.dashboard.overview.root,
            icon: lucide(LayoutGrid),
          },
        ],
      },
      {
        items: [
          {
            title: (
              <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
                Discover
              </span>
            ),
            path: paths.dashboard.campaign.view,
            icon: ICONS.discover,
          },
          {
            title: (
              <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
                My Campaigns
              </span>
            ),
            path: paths.dashboard.campaign.creator.manage,
            icon: lucide(Megaphone),
          },
          {
            title: (
              <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
                My Tasks
              </span>
            ),
            path: paths.dashboard.kanban,
            icon: ICONS.mytasks,
          },
          {
            title: (
              <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
                Media Kit
              </span>
            ),
            path: paths.dashboard.creator.mediaKitCreator,
            icon: ICONS.mediakit,
          },
          {
            title: (
              <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
                Invoice
              </span>
            ),
            path: paths.dashboard.creator.invoiceCreator,
            icon: lucide(Receipt),
          },
        ],
      },
    ],
    []
  );

  const financeNavigations = useMemo(
    () => [
      {
        items: [
          {
            title: 'Overview',
            path: paths.dashboard.finance.root,
            icon: lucide(LayoutGrid),
          },
        ],
      },
      {
        items: [
          {
            title: 'Campaign',
            path: paths.dashboard.campaign.view,
            icon: lucide(Megaphone),
          },
          {
            title: 'Clients',
            path: paths.dashboard.company.discover,
            icon: lucide(Gem),
          },
          {
            title: 'Invoices',
            path: paths.dashboard.finance.invoice,
            icon: lucide(Receipt),
          },
        ],
      },
    ],
    []
  );

  // CS Lead navigations - adminNavigations without calendar and chats
  const csLeadNavigations = useMemo(() => adminNavigations, [adminNavigations]);

  const clientDemoNavigations = useMemo(
    () => [
      {
        items: [
          {
            title: 'Client Discovery Tool',
            path: paths.dashboard.discoveryTool.root,
            icon: lucide(UserSearch),
          },
          {
            title: 'Campaigns',
            path: paths.dashboard.demoCampaigns.root,
            icon: lucide(Megaphone),
          },
        ],
      },
    ],
    []
  );

  // // add finance naviagation
  const navigations = useMemo(
    // eslint-disable-next-line no-nested-ternary
    () => {
      if (user?.role === 'superadmin') {
        return adminNavigations;
      }
      if (user?.role === 'creator') {
        return creatorNavigations;
      }
      if (user?.role === 'client') {
        return adminNavigations;
      }
      if (user?.role === 'client_demo') {
        return clientDemoNavigations;
      }
      if (user?.role === 'admin' && user?.admin?.role?.name === 'Finance') {
        return financeNavigations;
      }
      if (user?.admin?.role?.name === 'CSM') {
        return adminNavigations;
      }
      if (user?.admin?.role?.name === 'CSL') {
        return csLeadNavigations;
      }

      // New version uses slug for uniqueness
      if (user?.role === 'admin' && user?.admin?.role?.slug === 'sales_and_marketing') {
        return adminNavigations;
      }

      return [];
    },

    [
      adminNavigations,
      creatorNavigations,
      user,
      financeNavigations,
      csLeadNavigations,
      clientDemoNavigations,
    ]
  );

  const data = useMemo(() => {
    const baseData = [...navigations];

    if (user?.role === 'client_demo') {
      return baseData;
    }

    // CS Lead should not have access to calendar and chats
    if (user?.admin?.role?.name !== 'CSL') {
      baseData.push({
        items:
          user?.role === 'client'
            ? [
                {
                  title: (
                    <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
                      Calendar
                    </span>
                  ),
                  path: paths.dashboard.calendar.root,
                  icon: ICONS.calendar,
                },
              ]
            : [],
      });
    }

    baseData.push({
      items: [
        {
          title: (
            <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>FAQ</span>
          ),
          path: paths.dashboard.faq,
          icon: lucide(HelpCircle),
        },
        {
          title: (
            <span style={{ fontSize: '15px', fontWeight: 500, letterSpacing: '0px' }}>
              Settings
            </span>
          ),
          path: paths.dashboard.user.profile,
          icon: needsPhoneNumber ? (
            <span style={{ position: 'relative', display: 'inline-flex' }}>
              {lucide(Settings)}
              <span
                style={{
                  top: -1,
                  right: -1,
                  width: 9,
                  height: 9,
                  position: 'absolute',
                  borderRadius: '50%',
                  backgroundColor: '#F5A623',
                  border: '1.5px solid #FFFFFF',
                }}
              />
            </span>
          ) : (
            lucide(Settings)
          ),
        },
      ],
    });

    return baseData;
  }, [navigations, needsPhoneNumber, unreadMessageCount, user?.admin?.role?.name, user?.role]);

  return data;
}
