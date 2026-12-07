import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MobileDeviceRegistration } from "./mobile/MobileDeviceRegistration";
import { MobileEmbedContext, type MobileEmbed } from "./mobile/MobileEmbed";
import type { MobileLang } from "./mobile/MobileShell";
/**
 * Web 与移动端共用同一个设备注册流程实例。
 *
 * 两端的页面树都常驻挂载、只用 CSS 按断点隐藏；如果各自渲染一份 MobileDeviceRegistration，
 * 拖动窗口跨过 768px 时看到的是另一份状态（流程像被刷新了）。这里由 App 只渲染一份，
 * 通过 portal 渲染进一个游离的宿主节点，再把宿主节点挂到当前可见端的插槽（RegistrationSlot）里：
 * 跨断点只是移动 DOM，组件不卸载，验证结果、计时中的加载、已注册的 SML 等全部保留。
 *
 * 两端都离开设备注册页（两个插槽都卸载）时重挂载流程，保持「离开再进入回到首页」的原有行为。
 */
export type RegistrationLayout = "web" | "mobile";
type Slot = { element: HTMLElement; overlayRoot: HTMLElement | null; scrollRoot: HTMLElement | null; onReturnHome?: () => void };
type Registry = { register: (layout: RegistrationLayout, slot: Slot) => () => void; requestReset: () => void };
const RegistryContext = createContext<Registry | null>(null);

export function SharedRegistrationProvider({ activeLayout, language, children }: { activeLayout: RegistrationLayout; language: MobileLang; children: ReactNode }) {
  const [host] = useState(() => {
    const element = document.createElement("div");
    // 宿主节点不参与布局，流程根节点直接作为插槽的子元素排版
    element.style.display = "contents";
    return element;
  });
  const [slots, setSlots] = useState<Partial<Record<RegistrationLayout, Slot>>>({});
  const [instanceKey, setInstanceKey] = useState(0);
  const [resetRequest, setResetRequest] = useState(0);
  const hadSlot = useRef(false);

  const register = useCallback((layout: RegistrationLayout, slot: Slot) => {
    setSlots((current) => ({ ...current, [layout]: slot }));
    return () => setSlots((current) => {
      if (current[layout] !== slot) return current;
      const next = { ...current };
      delete next[layout];
      return next;
    });
  }, []);
  const requestReset = useCallback(() => setResetRequest((value) => value + 1), []);
  const registry = useMemo(() => ({ register, requestReset }), [register, requestReset]);

  const active = slots[activeLayout];
  const anySlot = Boolean(slots.web || slots.mobile);
  useLayoutEffect(() => {
    if (active) active.element.appendChild(host);
    else host.remove();
  }, [active, host]);
  // 两端都离开设备注册页：下次进入时从首页开始
  useLayoutEffect(() => {
    if (hadSlot.current && !anySlot) setInstanceKey((key) => key + 1);
    hadSlot.current = anySlot;
  }, [anySlot]);

  const embed: MobileEmbed = activeLayout === "web"
    ? { embedded: true, overlayRoot: active?.overlayRoot ?? null, scrollRoot: active?.scrollRoot ?? null }
    : { embedded: false, overlayRoot: null, scrollRoot: null };
  return (
    <RegistryContext.Provider value={registry}>
      {children}
      {createPortal(
        <MobileEmbedContext.Provider value={embed}>
          <MobileDeviceRegistration key={instanceKey} language={language} resetRequest={resetRequest} onReturnHome={active?.onReturnHome} />
        </MobileEmbedContext.Provider>,
        host,
      )}
    </RegistryContext.Provider>
  );
}

/** 共享注册流程在某一端的落点；流程会被挂到当前可见端的插槽里。 */
export function RegistrationSlot({ layout, overlayRoot = null, scrollRoot = null, onReturnHome, className }: { layout: RegistrationLayout; overlayRoot?: HTMLElement | null; scrollRoot?: HTMLElement | null; onReturnHome?: () => void; className?: string }) {
  const registry = useContext(RegistryContext);
  const element = useRef<HTMLDivElement>(null);
  const returnHome = useRef(onReturnHome);
  returnHome.current = onReturnHome;
  useLayoutEffect(() => {
    if (!registry || !element.current) return;
    return registry.register(layout, { element: element.current, overlayRoot, scrollRoot, onReturnHome: () => returnHome.current?.() });
  }, [registry, layout, overlayRoot, scrollRoot]);
  return <div ref={element} className={className ?? "flex min-h-0 flex-1 flex-col"} />;
}

/** 顶部菜单再次点「设备注册」时请求流程回到首页（数据加载中会先弹「设备注册尚未完成」）。 */
export const useRegistrationReset = () => useContext(RegistryContext)?.requestReset ?? (() => {});
