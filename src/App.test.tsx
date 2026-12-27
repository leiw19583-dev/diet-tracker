import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from './App';
import { clearAllData, seedDemoData } from './storage/db';
import { useAppStore } from './store/useAppStore';

describe('wahaw v2.0 核心界面交互集成测试', () => {
  beforeEach(async () => {
    await clearAllData();
    useAppStore.setState({
      tab: 'today',
      snapOpen: false,
      companionOpen: false,
      theme: 'light',
    });
  });

  it('首次打开显示欢迎引导，点击载入演示数据后正常进入今日看板', async () => {
    render(<App />);

    expect(await screen.findByText('欢迎来到 wahaw')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /先载入演示数据逛一逛/i }));

    expect(await screen.findByText('今日餐食记录', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(await screen.findByText('黄焖鸡米饭（少油去皮）', {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it('在演示数据状态下可切换至科学趋势、食物库与设置页，并打开拍照识热量工作台', async () => {
    await seedDemoData();
    render(<App />);

    expect(await screen.findByText('今日餐食记录')).toBeInTheDocument();

    // 切到减脂餐定制页，验证清爽食材定制台与免费模型透明说明
    fireEvent.click(screen.getAllByRole('button', { name: '减脂餐' })[0]);
    expect(await screen.findByText('懒人减脂餐', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(await screen.findByText(/GLM-4-Flash/, {}, { timeout: 4000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '番茄' }));
    fireEvent.click(screen.getByRole('button', { name: '鸡蛋' }));
    expect(await screen.findByText('已选现有食材（2）', {}, { timeout: 4000 })).toBeInTheDocument();

    // 切到科学趋势页，验证 EWMA 与动态 TDEE 模块渲染
    fireEvent.click(screen.getAllByRole('button', { name: '趋势' })[0]);
    expect(await screen.findByText('科学趋势与代谢', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(await screen.findByText('动态代谢 TDEE 洞察', {}, { timeout: 4000 })).toBeInTheDocument();

    // 切到设置页，验证免费 AI 模型预设、紫韵手绘主题与食物库管理入口
    fireEvent.click(screen.getAllByRole('button', { name: '我的' })[0]);
    expect(await screen.findByText('AI 拍照识热量引擎（免费自带 Key）', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(await screen.findByText('智谱开放平台', {}, { timeout: 4000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /紫韵手绘/i }));
    expect(document.documentElement.classList.contains('theme-sketch')).toBe(true);

    // 从设置页进入食物营养库管理
    fireEvent.click(screen.getByRole('button', { name: /食物营养库管理/i }));
    expect(await screen.findByText('食物营养库', {}, { timeout: 4000 })).toBeInTheDocument();

    // 打开 C 位拍照识热量工作台，并用原生返回钩子关闭
    fireEvent.click(screen.getAllByRole('button', { name: /拍一餐|拍照识别热量/i })[0]);
    await waitFor(() => {
      expect(screen.getByText('拍下你的餐盘，自动拆解食材算热量')).toBeInTheDocument();
    });
    let backHandled = false;
    act(() => {
      backHandled = Boolean(window.__wahawHandleBack?.());
    });
    expect(backHandled).toBe(true);

    // 切回今日主界面，打开左侧伴侣抽屉并验证原生返回键收起抽屉不退出应用
    fireEvent.click(screen.getAllByRole('button', { name: '今日' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /打开.*伴侣副屏/i }, { timeout: 5000 }));
    expect(await screen.findByText('成长进化进度', {}, { timeout: 4000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /阿柴/i }));
    fireEvent.click(screen.getByRole('button', { name: '治愈成长 · 不罚' }));
    expect(await screen.findByText(/治愈模式：专注日常打卡与正向进化/, {}, { timeout: 4000 })).toBeInTheDocument();
    act(() => {
      backHandled = Boolean(window.__wahawHandleBack?.());
    });
    expect(backHandled).toBe(true);
    expect(useAppStore.getState().companionOpen).toBe(false);
  }, 30_000);
});
