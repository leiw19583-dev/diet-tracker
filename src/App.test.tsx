import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from './App';
import { clearAllData, getProfile, saveCycleSettings, seedDemoData } from './storage/db';
import { todayStr } from './domain/nutrition/dateUtils';
import { useAppStore } from './store/useAppStore';

describe('wahaw v2.0 核心界面交互集成测试', () => {
  beforeEach(async () => {
    await clearAllData();
    useAppStore.setState({
      tab: 'today',
      snapOpen: false,
      companionOpen: false,
      settingsFocusTarget: null,
      theme: 'light',
      aiConfig: {
        provider: 'zhipu',
        apiKey: '',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        model: 'glm-4.6v-flash',
        thinkingMode: 'deep',
      },
    });
  });

  it('首次引导可清空并修改身体数据的第一位数字，正确保存后进入主界面', async () => {
    render(<App />);

    expect(await screen.findByText('欢迎来到 wahaw')).toBeInTheDocument();

    const ageInput = screen.getByLabelText('年龄（岁）') as HTMLInputElement;
    const heightInput = screen.getByLabelText('身高（厘米）') as HTMLInputElement;
    const weightInput = screen.getByLabelText('当前体重（公斤）') as HTMLInputElement;
    const targetInput = screen.getByLabelText('目标体重（公斤）') as HTMLInputElement;

    // 关键回归：完全删空（包括第一位数字）时绝不能自动弹回默认值
    fireEvent.change(ageInput, { target: { value: '' } });
    expect(ageInput.value).toBe('');
    fireEvent.change(ageInput, { target: { value: '19' } });
    expect(ageInput.value).toBe('19');

    fireEvent.change(heightInput, { target: { value: '' } });
    expect(heightInput.value).toBe('');
    fireEvent.change(heightInput, { target: { value: '178' } });
    expect(heightInput.value).toBe('178');

    fireEvent.change(weightInput, { target: { value: '' } });
    expect(weightInput.value).toBe('');
    fireEvent.change(weightInput, { target: { value: '72.5' } });
    expect(weightInput.value).toBe('72.5');

    fireEvent.change(targetInput, { target: { value: '' } });
    expect(targetInput.value).toBe('');
    fireEvent.change(targetInput, { target: { value: '65' } });
    expect(targetInput.value).toBe('65');

    fireEvent.click(screen.getByRole('button', { name: /规律运动/i }));
    fireEvent.click(screen.getByRole('button', { name: '开始轻盈记录' }));
    expect(await screen.findByText('今日餐食记录', {}, { timeout: 4000 })).toBeInTheDocument();

    const saved = await getProfile();
    expect(saved?.age).toBe(19);
    expect(saved?.height).toBe(178);
    expect(saved?.weight).toBe(72.5);
    expect(saved?.targetWeight).toBe(65);
    expect(saved?.activityLevel).toBe('moderate');
  });

  it('拍照识别热量前检测 AI 模型状态，无可用模型时点拍照自动跳转到 API Key 配置页', async () => {
    await seedDemoData();
    render(<App />);

    expect(await screen.findByText('今日餐食记录')).toBeInTheDocument();

    // 未配置 Key 时打开拍一餐，应明确提示模型不可用并显示当前配置模型名
    fireEvent.click(screen.getAllByRole('button', { name: /拍一餐|拍照识别热量/i })[0]);
    expect(await screen.findByText('未检测到可用的 AI 视觉模型')).toBeInTheDocument();
    expect(screen.getByText(/当前模型：智谱开放平台 · glm-4\.6v-flash/)).toBeInTheDocument();

    // 点击立即拍照应自动关闭弹窗并跳转至设置页 AI API Key 配置区
    fireEvent.click(screen.getByRole('button', { name: /立即拍照/i }));
    await waitFor(() => {
      expect(useAppStore.getState().snapOpen).toBe(false);
      expect(useAppStore.getState().tab).toBe('settings');
    });
    expect(await screen.findByText('AI 拍照识热量引擎（免费自带 Key）')).toBeInTheDocument();

    // 配置有效智谱 Key 后再打开拍一餐，应直接显示模型已就绪及具体模型名
    act(() => {
      useAppStore.getState().setAiConfig({ apiKey: 'validkeyid.secret123' });
    });
    fireEvent.click(screen.getAllByRole('button', { name: /拍一餐|拍照识别热量/i })[0]);
    expect(await screen.findByText('AI 视觉模型已就绪')).toBeInTheDocument();
    expect(screen.getByText(/当前模型：智谱开放平台 · glm-4\.6v-flash/)).toBeInTheDocument();
  });

  it('减脂餐 AI 厨神未配 Key 自动引导至设置页，设置页仅保留两家供应商并可打开小白图文教程', async () => {
    await seedDemoData();
    render(<App />);

    expect(await screen.findByText('今日餐食记录')).toBeInTheDocument();

    // 验证生理期智能护航卡片与打卡海报弹窗
    expect(await screen.findByText(/减脂黄金周/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /生成小红书打卡海报/i }));
    expect(await screen.findByText('生成小红书手账风打卡海报')).toBeInTheDocument();
    act(() => {
      window.__wahawHandleBack?.();
    });

    // 切到减脂餐页：无 Key 时显示不可用，点免费 AI 厨神自动跳转到设置页
    fireEvent.click(screen.getAllByRole('button', { name: '减脂餐' })[0]);
    expect(await screen.findByText('未检测到可用 AI 厨神模型')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /免费 AI 厨神/i }));
    await waitFor(() => {
      expect(useAppStore.getState().tab).toBe('settings');
    });

    // 设置页只保留智谱开放平台 + 硅基流动，其他 4 家彻底移除
    expect(await screen.findByText('智谱开放平台')).toBeInTheDocument();
    expect(screen.getByText('硅基流动 SiliconFlow')).toBeInTheDocument();
    expect(screen.queryByText('Google Gemini')).not.toBeInTheDocument();
    expect(screen.queryByText('OpenRouter')).not.toBeInTheDocument();
    expect(screen.queryByText(/本地 Ollama/)).not.toBeInTheDocument();

    // 点击打开纯新手保姆级图文教程弹窗
    fireEvent.click(screen.getByRole('button', { name: /零基础保姆级图文教程/i }));
    expect(await screen.findByText('零基础保姆级 API Key 图文教程')).toBeInTheDocument();
    expect(screen.getByText(/避坑必看！表格向左滑再点「复制」/)).toBeInTheDocument();
    act(() => {
      window.__wahawHandleBack?.();
    });

    // 验证「关于 wahaw」入口显示「有新版本」且点开后展示完整更新卡片与三通道切换
    act(() => {
      useAppStore.getState().setUpdateCheckState({
        checking: false,
        result: {
          status: 'update-available',
          currentVersion: '2.2.0',
          checkedAt: Date.now(),
          latest: {
            version: '2.3.0',
            tag: 'v2.3.0',
            publishedAt: '2026-12-29T00:00:00Z',
            apkName: 'wahaw-android.apk',
            apkSize: 7_550_000,
            sha256: 'a'.repeat(64),
            downloadUrl: 'https://github.com/leiw19583-dev/wahaw/releases/download/v2.3.0/wahaw-android.apk',
            releaseUrl: 'https://github.com/leiw19583-dev/wahaw/releases/tag/v2.3.0',
            notes: '直接覆盖安装即可保留全部本地数据。',
            checkedChannelLabel: 'GitHub 直连',
          },
        },
      });
    });

    expect(await screen.findByText('有新版本')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /关于 wahaw/i }));
    expect(await screen.findByText('发现新版本 v2.3.0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /下载并安装/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /浏览器打开/i })).toBeInTheDocument();
    expect(screen.getByText(/安装前强制校验 SHA-256 完整性/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '国内加速' }));
    expect(useAppStore.getState().updateChannel).toBe('cn-mirror');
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

  it('v2.2.1 经期暖护缓冲同步生效于热量环，支持 16+8 轻断食与存为常吃套餐 1 秒复记', async () => {
    await seedDemoData();
    await saveCycleSettings({
      enabled: true,
      cycleLength: 28,
      periodLength: 5,
      periodStarts: [todayStr()],
    });
    render(<App />);

    expect(await screen.findByText('今日餐食记录')).toBeInTheDocument();
    // 经期第 1 天：基础预算 1550 + 经期暖护缓冲 100 = 1650，且界面显示 (含+100)
    expect(await screen.findByText(/目标 1650/)).toBeInTheDocument();
    expect(screen.getByText(/\(含\+100\)/)).toBeInTheDocument();

    // 16+8 轻断食一键开启并展示经期温柔提醒
    expect(screen.getByText(/16:8 轻断食/)).toBeInTheDocument();
    expect(screen.getByText(/经期暖护提醒/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /开始断食/i }));
    expect(await screen.findByText(/消化吸收期/)).toBeInTheDocument();

    // 将已有早餐存为常吃套餐
    const savePresetBtns = screen.getAllByRole('button', { name: /存为常吃套餐/i });
    fireEvent.click(savePresetBtns[0]);
    expect(await screen.findByText('存为我的常吃套餐')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '保存常吃套餐' }));
    expect(await screen.findByText(/已存为常吃套餐/)).toBeInTheDocument();
  }, 20_000);
});
