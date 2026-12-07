import { useEffect, useState } from "react";
import { RegistrationSlot } from "./SharedRegistration";
import { FloatingScrollbar, ScrollAreaPrimitive } from "./ui/scroll-area";
/**
 * Web 端「设备注册」：暂不做 Web 版设计，直接把移动端设备注册流程嵌在一张手机尺寸（375 宽）的卡片里。
 * 不带移动端顶部导航；页面标题栏（设备注册 / 设备数据…）全部保留。
 * 卡片内部自己滚动，底部操作条贴卡片底部，页签吸附在卡片顶部，底部面板只盖住卡片。
 */
/** 流程本身由 App 的 SharedRegistrationProvider 渲染（与移动端共用一份，跨断点不重置），这里只提供卡片和插槽。 */
export function WebDeviceRegistration({ onReturnHome }: { onReturnHome?: () => void }) {
  const [overlayRoot, setOverlayRoot] = useState<HTMLDivElement | null>(null);
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);
  useEmbeddedDialogFrame(overlayRoot);
  return (
    // 外层与其他 Web 页面一致的白色内容卡片；手机卡片内沿用移动端的页面底色（bg-page），与白色外层区分开
    <div className="mx-4 mt-5 flex justify-center rounded-lg border border-stroke bg-container py-5 md:mx-6">
      <div
        ref={setOverlayRoot}
        className="relative h-[min(812px,calc(100dvh-178px))] min-h-[560px] w-[375px] shrink-0 overflow-hidden rounded-xl border border-stroke bg-page"
      >
        {/* 与主内容区相同的悬浮滚动条：内容超出且鼠标悬停时才出现，不占宽度（Radix ScrollArea type="hover"）。
            Radix 会把内容包一层 display:table 的 div，这里改成撑满高度的 flex 列，底部操作条才能贴住卡片底部。 */}
        <ScrollAreaPrimitive.Root type="hover" scrollHideDelay={600} className="relative h-full overflow-hidden">
          <ScrollAreaPrimitive.Viewport ref={setScrollRoot} className="size-full overscroll-contain [&>div]:!flex [&>div]:min-h-full [&>div]:flex-col">
            <RegistrationSlot layout="web" overlayRoot={overlayRoot} scrollRoot={scrollRoot} onReturnHome={onReturnHome} />
          </ScrollAreaPrimitive.Viewport>
          <FloatingScrollbar orientation="vertical" />
        </ScrollAreaPrimitive.Root>
      </div>
    </div>
  );
}

/**
 * 移动端弹窗（tdesign-mobile-react Dialog 1.0.0 不支持 attach，只能渲染到 body）在 Web 卡片里的定位：
 * 把卡片在视口中的位置写成 <html> 上的 CSS 变量，并加 `km-embed-active` 类，
 * tdesign-patches.css 据此把注册弹窗居中到卡片、蒙层只盖住卡片。卡片不可见（移动端布局）时去掉类。
 */
function useEmbeddedDialogFrame(frame: HTMLElement | null) {
  useEffect(() => {
    if (!frame) return;
    const root = document.documentElement;
    const update = () => {
      const rect = frame.getBoundingClientRect();
      const visible = rect.width > 0 && rect.height > 0;
      root.classList.toggle("km-embed-active", visible);
      if (!visible) return;
      root.style.setProperty("--km-embed-x", `${rect.left}px`);
      root.style.setProperty("--km-embed-y", `${rect.top}px`);
      root.style.setProperty("--km-embed-w", `${rect.width}px`);
      root.style.setProperty("--km-embed-h", `${rect.height}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    window.addEventListener("resize", update);
    // 主内容区滚动时卡片位置会变（捕获阶段才能收到子元素的 scroll）
    document.addEventListener("scroll", update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", update, true);
      root.classList.remove("km-embed-active");
      ["--km-embed-x", "--km-embed-y", "--km-embed-w", "--km-embed-h"].forEach((name) => root.style.removeProperty(name));
    };
  }, [frame]);
}
