import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import "./index.css";
import App from "./App";
import { ROUTER_BASE } from "./api";
import { brand } from "./brand";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: brand.colorStrong,
          colorLink: brand.colorStrong,
          colorLinkHover: brand.color,
          colorLinkActive: brand.colorMuted,
          borderRadius: 8,
        },
        components: {
          Menu: { itemSelectedBg: brand.colorSoft, itemSelectedColor: brand.colorStrong, itemActiveBg: brand.colorSoft },
        },
      }}
    >
      <BrowserRouter basename={ROUTER_BASE || "/"}>
        <App />
      </BrowserRouter>
    </ConfigProvider>
  </React.StrictMode>
);
