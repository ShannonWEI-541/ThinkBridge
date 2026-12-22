import type { Metadata } from "next";
import "./style.css";
import "./active.css";
import "./active-motion.css";

export const metadata: Metadata = {
  title:"ThinkBridge · 私人学习导师",
  description:"全学科提问与数理化互动课堂，从提示走向独立思考。",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
