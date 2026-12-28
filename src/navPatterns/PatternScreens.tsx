import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Search,
  Plus,
  Heart,
  User,
  Menu,
  X,
  ShoppingBag,
  Tag,
  Settings,
  HelpCircle,
  Zap,
  QrCode,
  Receipt,
  Smartphone,
  Landmark,
  Gift,
  Plane,
  Shield,
  BadgePercent,
  Coins,
  Clock,
  MoreHorizontal,
  ArrowUp,
  MessageCircle,
  Share2,
  ChevronRight,
  ChevronLeft,
  Bike,
  Car,
  Navigation,
} from 'lucide-react';
import { NavPatternMeta } from './data';

/* 01 — TAB BAR (MATCHA) */
export const TabBarPhone: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  const [active, setActive] = useState<'Feed' | 'Search' | 'Create' | 'Likes' | 'Profile'>('Feed');
  const tabs: Array<{ key: typeof active; icon: React.ReactNode }> = [
    { key: 'Feed', icon: <Home size={18} /> },
    { key: 'Search', icon: <Search size={18} /> },
    { key: 'Create', icon: <Plus size={18} /> },
    { key: 'Likes', icon: <Heart size={18} /> },
    { key: 'Profile', icon: <User size={18} /> },
  ];

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: meta.softBg, padding: '8px 14px 14px', position: 'relative' }}>
      <div style={{ fontSize: 22, fontWeight: 800, color: meta.titleColor, marginBottom: 12 }}>
        {active}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        {[1, 2, 3].map((i) => (
          <div key={i} style={{ background: '#F8F7F2', borderRadius: 16, padding: 12, border: '1px solid rgba(76,88,6,0.12)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(76,88,6,0.16)' }} />
              <div style={{ height: 9, width: 92, borderRadius: 999, background: 'rgba(26,70,37,0.18)' }} />
            </div>
            <div style={{ height: i === 1 ? 82 : 56, borderRadius: 10, background: 'rgba(76,88,6,0.1)' }} />
          </div>
        ))}
      </div>
      {/* Floating bottom tab bar with layoutId spring circle */}
      <div
        style={{
          height: 56,
          borderRadius: 999,
          background: '#1A1A1A',
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          alignItems: 'center',
          padding: '0 6px',
          marginTop: 10,
          boxShadow: '0 10px 24px rgba(0,0,0,0.2)',
        }}
      >
        {tabs.map((t) => {
          const isOn = active === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActive(t.key)}
              aria-label={t.key}
              style={{
                position: 'relative',
                height: 44,
                border: 'none',
                background: 'transparent',
                color: isOn ? '#FFFFFF' : '#A1A1AA',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              {isOn && (
                <motion.span
                  layoutId="tabBarActiveCircle"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  style={{
                    position: 'absolute',
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: meta.accent,
                  }}
                />
              )}
              <span style={{ position: 'relative', zIndex: 1 }}>{t.icon}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* 02 — HAMBURGER MENU (CARAMEL) */
export const HamburgerPhone: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selected, setSelected] = useState('Home');
  const items = [
    { key: 'Home', icon: <Home size={16} /> },
    { key: 'Orders', icon: <ShoppingBag size={16} /> },
    { key: 'Wishlist', icon: <Heart size={16} /> },
    { key: 'Offers', icon: <Tag size={16} /> },
    { key: 'Settings', icon: <Settings size={16} /> },
    { key: 'Help', icon: <HelpCircle size={16} /> },
  ];

  return (
    <div style={{ flex: 1, position: 'relative', background: meta.softBg, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ height: 50, padding: '0 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          onClick={() => setDrawerOpen((o) => !o)}
          aria-label="Toggle menu"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: '1px solid rgba(88,42,20,0.2)',
            background: '#FFF7E8',
            color: meta.titleColor,
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
          }}
        >
          {drawerOpen ? <X size={17} /> : <Menu size={17} />}
        </button>
        <span style={{ fontWeight: 800, fontSize: 17, color: meta.titleColor }}>{selected}</span>
      </div>

      <div style={{ padding: '6px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[1, 2, 3].map((i) => (
          <div key={i} style={{ height: 92, borderRadius: 16, background: '#FFF7E8', border: '1px solid rgba(200,96,8,0.16)', padding: 12 }}>
            <div style={{ height: 10, width: '55%', borderRadius: 999, background: 'rgba(200,96,8,0.22)', marginBottom: 8 }} />
            <div style={{ height: 42, borderRadius: 10, background: 'rgba(200,96,8,0.1)' }} />
          </div>
        ))}
      </div>

      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              style={{ position: 'absolute', inset: 0, background: 'rgba(40,18,6,0.38)', zIndex: 5 }}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: '72%',
                background: '#FFF8EB',
                zIndex: 6,
                padding: '18px 12px',
                boxShadow: '12px 0 30px rgba(0,0,0,0.18)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingLeft: 6 }}>
                <span style={{ fontWeight: 900, fontSize: 15, color: meta.titleColor }}>Menu</span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  style={{ border: 'none', background: 'transparent', color: meta.titleColor, cursor: 'pointer' }}
                >
                  <X size={16} />
                </button>
              </div>
              {items.map((it) => {
                const isOn = selected === it.key;
                return (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => {
                      setSelected(it.key);
                      setDrawerOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: 'none',
                      background: isOn ? meta.accent : 'transparent',
                      color: isOn ? '#FFFFFF' : meta.titleColor,
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {it.icon} {it.key}
                  </button>
                );
              })}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

/* 03 — TOP TABS (STRAWBERRY) */
export const TopTabsPhone: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  const [tab, setTab] = useState<'For you' | 'Top charts' | 'Kids'>('For you');
  const tabs: Array<typeof tab> = ['For you', 'Top charts', 'Kids'];

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: meta.softBg, padding: '8px 14px 14px' }}>
      <div style={{ fontSize: 22, fontWeight: 800, color: meta.titleColor, marginBottom: 10 }}>Store</div>
      {/* Segmented Top Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', background: 'rgba(198,19,15,0.1)', borderRadius: 999, padding: 3, marginBottom: 14 }}>
        {tabs.map((t) => {
          const isOn = tab === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              style={{
                position: 'relative',
                border: 'none',
                background: 'transparent',
                padding: '7px 4px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 800,
                color: isOn ? '#FFFFFF' : meta.titleColor,
                cursor: 'pointer',
              }}
            >
              {isOn && (
                <motion.span
                  layoutId="topTabPill"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  style={{ position: 'absolute', inset: 0, borderRadius: 999, background: meta.accent }}
                />
              )}
              <span style={{ position: 'relative', zIndex: 1 }}>{t}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {tab === 'For you' && (
          <motion.div
            key="fy"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22 }}
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}
          >
            {[1, 2, 3, 4].map((i) => (
              <div key={i} style={{ background: '#FFF5F7', borderRadius: 16, padding: 10, border: '1px solid rgba(198,19,15,0.14)' }}>
                <div style={{ height: 74, borderRadius: 10, background: 'rgba(198,19,15,0.14)', marginBottom: 8 }} />
                <div style={{ height: 8, width: '75%', borderRadius: 999, background: 'rgba(172,21,56,0.28)' }} />
              </div>
            ))}
          </motion.div>
        )}
        {tab === 'Top charts' && (
          <motion.div
            key="tc"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} style={{ background: '#FFF5F7', borderRadius: 14, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10, border: '1px solid rgba(198,19,15,0.14)' }}>
                <span style={{ fontSize: 16, fontWeight: 900, color: meta.accent, width: 18 }}>{n}</span>
                <div style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(198,19,15,0.16)' }} />
                <div style={{ height: 9, flex: 1, borderRadius: 999, background: 'rgba(172,21,56,0.24)' }} />
              </div>
            ))}
          </motion.div>
        )}
        {tab === 'Kids' && (
          <motion.div
            key="kd"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22 }}
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}
          >
            {['#FEE2E2', '#FEF3C7', '#E0F2FE', '#DCFCE7'].map((bg, i) => (
              <div key={i} style={{ height: 106, borderRadius: 20, background: bg, display: 'grid', placeItems: 'center', fontWeight: 800, color: meta.titleColor, fontSize: 13 }}>
                Pack {i + 1}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* 04 — BOTTOM SHEET (DEEP TEAL) */
export const BottomSheetPhone: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  const [ride, setRide] = useState<'Bike' | 'Auto' | 'Cab'>('Auto');
  const rides: Array<{ key: typeof ride; price: string; eta: string; icon: React.ReactNode }> = [
    { key: 'Bike', price: '$5', eta: '2 min', icon: <Bike size={18} /> },
    { key: 'Auto', price: '$9', eta: '3 min', icon: <Navigation size={18} /> },
    { key: 'Cab', price: '$16', eta: '5 min', icon: <Car size={18} /> },
  ];

  return (
    <div className="np-map-bg" style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
      {/* Soft river curve */}
      <div style={{ position: 'absolute', left: -30, right: -30, top: 86, height: 26, background: '#B4D9D8', transform: 'rotate(-14deg)', opacity: 0.85 }} />
      {/* Pulsing location dot */}
      <div className="np-loc-pulse" />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '40%',
          transform: 'translate(-50%, -50%)',
          width: 16,
          height: 16,
          borderRadius: '50%',
          background: meta.accent,
          border: '3px solid #FFFFFF',
          boxShadow: '0 4px 10px rgba(11,94,99,0.45)',
        }}
      />

      {/* Draggable Bottom Sheet */}
      <motion.div
        drag="y"
        dragConstraints={{ top: -28, bottom: 72 }}
        dragElastic={0.14}
        initial={{ y: 12 }}
        animate={{ y: 0 }}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          background: '#F4F8F8',
          borderRadius: '26px 26px 0 0',
          padding: '10px 14px 20px',
          boxShadow: '0 -10px 28px rgba(11,94,99,0.18)',
          cursor: 'grab',
        }}
      >
        <div style={{ width: 38, height: 4, borderRadius: 999, background: 'rgba(11,94,99,0.28)', margin: '0 auto 12px' }} />
        <div style={{ fontSize: 16, fontWeight: 800, color: meta.titleColor, marginBottom: 10 }}>
          Choose a ride
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rides.map((r) => {
            const isOn = ride === r.key;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => setRide(r.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 14,
                  border: isOn ? `2px solid ${meta.accent}` : '1.5px solid rgba(11,94,99,0.14)',
                  background: isOn ? meta.softBg : '#FFFFFF',
                  color: '#111111',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 13 }}>
                  <span style={{ color: meta.accent }}>{r.icon}</span>
                  {r.key} <span style={{ fontSize: 11, fontWeight: 600, color: '#64748B' }}>· {r.eta}</span>
                </span>
                <span style={{ fontWeight: 900, fontSize: 14, color: meta.titleColor }}>{r.price}</span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};

/* 05 — HUB & SPOKE (MANGO) */
export const HubSpokePhone: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  const [selected, setSelected] = useState('Pay');
  const tools = [
    { key: 'Pay', icon: <Zap size={17} /> },
    { key: 'Scan', icon: <QrCode size={17} /> },
    { key: 'Bills', icon: <Receipt size={17} /> },
    { key: 'Recharge', icon: <Smartphone size={17} /> },
    { key: 'Bank', icon: <Landmark size={17} /> },
    { key: 'Rewards', icon: <Gift size={17} /> },
    { key: 'Travel', icon: <Plane size={17} /> },
    { key: 'Insure', icon: <Shield size={17} /> },
    { key: 'Loans', icon: <BadgePercent size={17} /> },
    { key: 'Gold', icon: <Coins size={17} /> },
    { key: 'History', icon: <Clock size={17} /> },
    { key: 'More', icon: <MoreHorizontal size={17} /> },
  ];

  return (
    <div style={{ flex: 1, background: meta.softBg, padding: '8px 14px 14px', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: 22, fontWeight: 800, color: meta.titleColor, marginBottom: 4 }}>Home</div>
      <div style={{ fontSize: 11, fontWeight: 700, color: meta.titleColor, opacity: 0.72, marginBottom: 14 }}>
        Selected: {selected}
      </div>

      <div style={{ position: 'relative', flex: 1 }}>
        {/* Subtle SVG spoke lines from center hub */}
        <svg viewBox="0 0 280 340" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          {tools.map((t, idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            const tx = 48 + col * 92;
            const ty = 42 + row * 84;
            const active = selected === t.key;
            return (
              <line
                key={t.key}
                x1="140"
                y1="170"
                x2={tx}
                y2={ty}
                stroke={active ? meta.accent : 'rgba(181,68,7,0.16)'}
                strokeWidth={active ? 2.5 : 1.2}
              />
            );
          })}
        </svg>

        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, zIndex: 1 }}>
          {tools.map((t) => {
            const isOn = selected === t.key;
            return (
              <motion.button
                key={t.key}
                type="button"
                whileTap={{ scale: 0.92 }}
                whileHover={{ scale: 1.05 }}
                onClick={() => setSelected(t.key)}
                style={{
                  height: 70,
                  borderRadius: 16,
                  border: isOn ? `2px solid ${meta.accent}` : '1px solid rgba(181,68,7,0.16)',
                  background: isOn ? '#FFF8D6' : '#FFFBEF',
                  color: isOn ? meta.accent : meta.titleColor,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  fontSize: 10,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {t.icon}
                <span>{t.key}</span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* 06 — GESTURE NAV (BERRY) */
export const GesturePhone: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  const [index, setIndex] = useState(0);
  const cards = [
    { title: 'Reel 01', bg: 'linear-gradient(160deg, #463070 0%, #896BB6 100%)' },
    { title: 'Reel 02', bg: 'linear-gradient(160deg, #2D1E4F 0%, #6D4C9E 100%)' },
    { title: 'Reel 03', bg: 'linear-gradient(160deg, #5B3E8C 0%, #A285CD 100%)' },
  ];

  const nextCard = () => setIndex((i) => (i + 1) % cards.length);

  return (
    <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#2D1E4F' }}>
      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          drag="y"
          dragConstraints={{ top: -80, bottom: 0 }}
          onDragEnd={(_, info) => {
            if (info.offset.y < -36) nextCard();
          }}
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -90, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 28 }}
          onClick={nextCard}
          style={{
            position: 'absolute',
            inset: 0,
            background: cards[index].bg,
            color: '#FFFFFF',
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            cursor: 'grab',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', opacity: 0.85 }}>
            {cards[index].title} / 03
          </div>

          <div style={{ alignSelf: 'center', textAlign: 'center' }}>
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 16px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.4)',
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: '0.08em',
              }}
            >
              <ArrowUp size={15} /> SWIPE UP
            </motion.div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '70%' }}>
              <div style={{ height: 10, width: '65%', borderRadius: 999, background: 'rgba(255,255,255,0.55)' }} />
              <div style={{ height: 8, width: '90%', borderRadius: 999, background: 'rgba(255,255,255,0.3)' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
              <Heart size={20} />
              <MessageCircle size={20} />
              <Share2 size={20} />
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

/* 07 — STACK NAV (MOCHA) */
export const StackPhone: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  const [detail, setDetail] = useState<string | null>(null);
  const items = [
    'Push notifications',
    'Email',
    'SMS',
    'Sound',
    'Vibration',
    'Do not disturb',
  ];

  return (
    <div style={{ flex: 1, position: 'relative', background: meta.softBg, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <AnimatePresence mode="wait">
        {!detail ? (
          <motion.div
            key="list"
            initial={{ x: -30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            style={{ padding: '8px 14px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.09em', color: meta.accent }}>
              SETTINGS / NOTIFICATIONS
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: meta.titleColor, marginBottom: 6 }}>
              Notifications
            </div>
            {items.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setDetail(item)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: 14,
                  background: '#FCF6F2',
                  border: '1px solid rgba(149,102,71,0.18)',
                  color: meta.titleColor,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <span>{item}</span>
                <ChevronRight size={16} color={meta.accent} />
              </button>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="detail"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            style={{ padding: '8px 14px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <button
              type="button"
              onClick={() => setDetail(null)}
              style={{
                width: 'fit-content',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid rgba(149,102,71,0.28)',
                background: '#FCF6F2',
                color: meta.titleColor,
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={15} /> Back
            </button>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.09em', color: meta.accent }}>
              SETTINGS / NOTIFICATIONS / {detail.toUpperCase()}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: meta.titleColor }}>{detail}</div>
            <div style={{ background: '#FCF6F2', borderRadius: 16, padding: 14, border: '1px solid rgba(149,102,71,0.18)', fontSize: 13, color: meta.titleColor, lineHeight: 1.55 }}>
              Configure alert preferences, timing, and quiet hours for <strong>{detail}</strong>.
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const PatternPhoneContent: React.FC<{ meta: NavPatternMeta }> = ({ meta }) => {
  switch (meta.id) {
    case 1: return <TabBarPhone meta={meta} />;
    case 2: return <HamburgerPhone meta={meta} />;
    case 3: return <TopTabsPhone meta={meta} />;
    case 4: return <BottomSheetPhone meta={meta} />;
    case 5: return <HubSpokePhone meta={meta} />;
    case 6: return <GesturePhone meta={meta} />;
    case 7: return <StackPhone meta={meta} />;
    default: return <TabBarPhone meta={meta} />;
  }
};
