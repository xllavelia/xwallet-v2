import React, { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  Navigate
} from "react-router-dom";

import { AuthStatusProvider } from "./AuthStatusContext";
import NotificationCenter from "./NotificationCenter";
import PinPromptModal from "./PinPromptModal";
import AppLockGate from "./AppLockGate";

import "./Main.css";
import "./Transfersystem.css";

import RootGate from "./RootGate";
import BanGate from "./BanGate";
import MaintenanceOverlay from "./MaintenanceOverlay";
import { LoadingState } from "./LoadingState";
import RequireAuth from "./RequireAuth";
import RequireAdmin from "./RequireAdmin";
import LoadingGate from "./LoadingGate";
import Services from "./Services";
import BottomNav from "./BottomNav";
import BalanceCard from "./BalanceCard";
import PageTransition from "./PageTransition";

const Send = lazy(() => import("./Send"));
const TelegramOidcCallback = lazy(() => import("./TelegramOidcCallback"));
const HomeLend = lazy(() => import("./HomeLend"));
const Buy = lazy(() => import("./Buy"));
const Get = lazy(() => import("./Get"));
const Profile = lazy(() => import("./Profile"));
const Community = lazy(() => import("./Community"));
const Chats = lazy(() => import("./Chats"));
const History = lazy(() => import("./History"));
const HistoryStats = lazy(() => import("./HistoryStats"));
const State = lazy(() => import("./State"));
const Bonus = lazy(() => import("./Bonus"));
const Referral = lazy(() => import("./Referral"));
const Trade = lazy(() => import("./Trade"));
const Order = lazy(() => import("./Order"));
const BattlePass = lazy(() => import("./BattlePass"));
const About = lazy(() => import("./About"));
const Emblem = lazy(() => import("./Emblem"));
const Ads = lazy(() => import("./ads"));
const Prime = lazy(() => import("./Prime"));
const PromoCode = lazy(() => import("./PromoCode"));
const SendCheck = lazy(() => import("./SendCheck"));
const TradeCoin = lazy(() => import("./TradeCoin"));
const Swap = lazy(() => import("./Swap"));
const Savings = lazy(() => import("./Savings"));
const Crypto = lazy(() => import("./Crypto"));
const Markets = lazy(() => import("./Markets"));
const MarketsTrade = lazy(() => import("./MarketsTrade"));
const MarketAsset = lazy(() => import("./MarketAsset"));
const Rocket = lazy(() => import("./Rocket"));
const P2PMarket = lazy(() => import("./P2PMarket"));
const P2PBrowse = lazy(() => import("./P2PBrowse"));
const P2PListingDetail = lazy(() => import("./P2PListingDetail"));
const P2PDealStatus = lazy(() => import("./P2PDealStatus"));
const P2PMerchant = lazy(() => import("./P2PMerchant"));
const P2PCreateListing = lazy(() => import("./P2PCreateListing"));
const P2PDeals = lazy(() => import("./P2PDeals"));
const Pixel = lazy(() => import("./Pixel"));
const Flip = lazy(() => import("./Flip"));
const Ticket = lazy(() => import("./Ticket"));
const Rewards = lazy(() => import("./Rewards"));
const Mining = lazy(() => import("./Mining"));
const MiningShop = lazy(() => import("./MiningShop"));
const Empire = lazy(() => import("./Empire"));
const Slots = lazy(() => import("./Slots"));
const Blackjack = lazy(() => import("./Blackjack"));
const Poker = lazy(() => import("./Poker"));
const Quests = lazy(() => import("./Quests"));
const Nft = lazy(() => import("./Nft"));
const NftInventory = lazy(() => import("./NftInventory"));
const NftMarket = lazy(() => import("./NftMarket"));
const NftCollection = lazy(() => import("./NftCollection"));
const NftUpgrade = lazy(() => import("./NftUpgrade"));
const NftMerge = lazy(() => import("./NftMerge"));
const AdminPanel = lazy(() => import("./AdminPanel"));
const Ecosystem = lazy(() => import("./Ecosystem"));
const Sync = lazy(() => import("./Sync"));


const routeElement = Component => (
  <Suspense fallback={<LoadingState label="Loading" />}>
    <Component />
  </Suspense>
);

const islandRoutes = [
  { path: "send", element: routeElement(Send) },
  { path: "homelend", element: routeElement(HomeLend) },
  { path: "buy", element: routeElement(Buy) },
  { path: "get", element: routeElement(Get) },
  { path: "setting", element: routeElement(Profile) },
  { path: "profile", element: routeElement(Profile) },
  { path: "community", element: routeElement(Community) },
  { path: "chats", element: routeElement(Chats) },
  { path: "history", element: routeElement(History) },
  { path: "history/stats", element: routeElement(HistoryStats) },
  { path: "state", element: routeElement(State) },
  { path: "bonus", element: routeElement(Bonus) },
  { path: "referral", element: routeElement(Referral) },
  { path: "crypto", element: routeElement(Crypto) },
  { path: "markets", element: routeElement(Markets) },
  { path: "markets/trade", element: routeElement(MarketsTrade) },
  { path: "markets/asset", element: routeElement(MarketAsset) },
  { path: "trade", element: routeElement(Trade) },
  { path: "order", element: routeElement(Order) },
  { path: "battlepass", element: routeElement(BattlePass) },
  { path: "emblem", element: routeElement(Emblem) },
  { path: "about", element: routeElement(About) },
  { path: "ads", element: routeElement(Ads) },
  { path: "prime", element: routeElement(Prime) },
  { path: "promocode", element: routeElement(PromoCode) },
  { path: "sendcheck", element: routeElement(SendCheck) },
  { path: "tradecoin", element: routeElement(TradeCoin) },
  { path: "swap", element: routeElement(Swap) },
  { path: "savings", element: routeElement(Savings) },
  { path: "rocket", element: routeElement(Rocket) },
  { path: "p2p", element: routeElement(P2PMarket) },
  { path: "p2pbrowse", element: routeElement(P2PBrowse) },
  { path: "p2plisting", element: routeElement(P2PListingDetail) },
  { path: "p2pdeal", element: routeElement(P2PDealStatus) },
  { path: "p2pmerchant", element: routeElement(P2PMerchant) },
  { path: "p2pcreatelisting", element: routeElement(P2PCreateListing) },
  { path: "p2pdeals", element: routeElement(P2PDeals) },
  { path: "services", element: routeElement(Services) },
  { path: "pixel", element: routeElement(Pixel) },
  { path: "flip", element: routeElement(Flip) },
  { path: "ticket", element: routeElement(Ticket) },
  { path: "rewards", element: routeElement(Rewards) },
  { path: "mining", element: routeElement(Mining) },
  { path: "miningshop", element: routeElement(MiningShop) },
  { path: "empire", element: routeElement(Empire) },
  { path: "slots", element: routeElement(Slots) },
  { path: "blackjack", element: routeElement(Blackjack) },
  { path: "poker", element: routeElement(Poker) },
  { path: "quests", element: routeElement(Quests) },
  { path: "nft", element: routeElement(Nft) },
  { path: "nft/inventory", element: routeElement(NftInventory) },
  { path: "nft/market", element: routeElement(NftMarket) },
  { path: "nft/drop", element: routeElement(NftCollection) },
  { path: "nft/upgrade", element: routeElement(NftUpgrade) },
  { path: "nft/merge", element: routeElement(NftMerge) },
  { path: "ecosystem", element: routeElement(Ecosystem) },
  { path: "sync", element: routeElement(Sync) },

];

const NavigationBar = () => {
  return <nav></nav>;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <>
            <RootGate />
            <LoadingGate>
              <Outlet />
            </LoadingGate>
          </>
        }
      >
        <Route path="balancecard" element={<RequireAuth><BalanceCard /></RequireAuth>} />
        {islandRoutes.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={
              <RequireAuth>
                <PageTransition key={route.path}>
                  {route.element}
                </PageTransition>
              </RequireAuth>
            }
          />
        ))}
      </Route>

      <Route path="/services" element={<RequireAuth><Services /></RequireAuth>} />

      <Route path="/telegram/callback" element={routeElement(TelegramOidcCallback)} />

      <Route path="*" element={<Navigate to="/" replace />} />
      <Route path="/admin" element={<RequireAuth><RequireAdmin>{routeElement(AdminPanel)}</RequireAdmin></RequireAuth>} />
    </Routes>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <AuthStatusProvider>
        <BanGate />
        <MaintenanceOverlay />
        <NotificationCenter />
        <PinPromptModal />
        <AppLockGate />
        <NavigationBar />
        <AppRoutes />
        <BottomNav />
      </AuthStatusProvider>
    </BrowserRouter>
  );
};

export default App;