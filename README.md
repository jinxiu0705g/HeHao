# 和好局 · HeHao

[![Tests](https://github.com/jinxiu0705g/HeHao/actions/workflows/tests.yml/badge.svg)](https://github.com/jinxiu0705g/HeHao/actions/workflows/tests.yml)

**[打开调停室](https://jinxiu0705g.github.io/HeHao/) · [街坊评理](https://jinxiu0705g.github.io/HeHao/#jury) · [接入模型](#model) · [隐私说明](#privacy)**

一个给情侣、朋友和家人的中文沟通练习 Web App。分开看事情本身、说话方式和人情分寸，给双方各写一句能说出口的话。

[![迟到四十分钟后，如何分别回应行为和表达。虚构示例。](examples/walkthrough.gif)](https://jinxiu0705g.github.io/HeHao/)

> 小满等了四十分钟，阿川临时加班，迟到了也没发消息。小满说「你每次都这样，根本不在乎我」。

阿川可以先为耽误时间道歉，约好以后临时变动时怎么通知。小满也可以把「你每次都这样」换成「我不知道还要等多久，有点着急」。点击「判断来自哪几句话」核对依据，再切换两个名字看看不同的回复。

## 试一试

- **情侣、朋友、家人**各有虚构示例。切换关系，或者清空后输入两个人的对话。编辑自己的对话时，切换关系不会覆盖输入。
- **微信文本导入**支持粘贴、[TXT](examples/wechat.txt)、[CSV](examples/messages.csv) 和 [JSON](examples/messages.json)。请自行提供有权使用的双人纯文本。
- **街坊评理**内置三则虚构故事。投票后阅读另一种考虑，选择只在当前页面生效。无真实用户发帖、评论、票数聚合或排行。
- **本地分析**由可审查的中文规则驱动，优先寻找当事人自己承认的行为。没法核实的事会给出追问。规则对否定、反话、上下文、转述都可能判断错，不能代替事实核查或专业调解。

### 文本格式

```text
小林：我等了好久。
阿远：我迟到了，临时开会没告诉你。
```

也支持「昵称 空格 2026-03-12 20:45」下一行消息正文。CSV 使用 `sender,text` 表头，JSON 用 `[{"sender":"甲","text":"你好"},{"sender":"乙","text":"好"}]` 或带 `messages` 数组的对象。导入后先核对双方昵称、消息数与换行。不同工具导出的字段可能需要自行转换。

每次最多 500 条、8 万字符、512 KB，使用 UTF-8。模型预览最多 12000 字符。为保护隐私，样例均为虚构。

<a id="model"></a>
## 本地模型接入

公开 GitHub Pages 版只在浏览器内跑规则。使用 Node.js 22+ 在本机运行可接入 Chat Completions 兼容接口。运行时没有第三方依赖。

```bash
git clone https://github.com/jinxiu0705g/HeHao.git
cd HeHao
node --test
node server.js
```

打开 [127.0.0.1:8787](http://127.0.0.1:8787/)。默认未配置模型。要启用 API，在仓库根目录自行新建 `.env`，填写如下配置并改成自己的服务地址和模型名。

```dotenv
HEHAO_ENDPOINT=https://your-provider.example/v1/chat/completions
HEHAO_MODEL=your-model
HEHAO_API_KEY=
```

用 `node --env-file=.env server.js` 重新启动。使用可信的 HTTPS 接口，或者填本机模型的回环地址。若模型需要认证，只在本机环境变量或已忽略的 `.env` 中填写密钥。接口需支持 [Chat Completions](https://developers.openai.com/api/reference/resources/chat) 的消息和非流式文本响应格式。

选择「用模型再看看」，检查接收服务、关系和匿名化预览。手动删改残留隐私，经双方同意再发送。模型回复会在调停小笺内标注。若模型不可用，仍可运行本地规则。测试使用模拟接口。

<a id="privacy"></a>
## 隐私与使用边界

- 仅支持主动提供的文本，无法直接连接微信、读取加密备份、识别语音或截图。

- 页面不把对话写进本地存储或上传到社区。网页托管方仍会处理普通页面访问。公共设备用完请清空并关闭页面，复制的内容可能留在剪贴板里。
- 本地版仅监听回环地址。模型模式发送经确认的文本和关系类型。浏览器会替换说话人标签和部分姓名、号码、邮箱与链接，不能保证完全匿名。模型提供方可能保留数据并按量收费。
- 规则命中部分暴力、控制、自伤等风险词时会暂停评责，不再生成和解话术。检测可能误报或漏报。请勿依靠本工具判断是否安全。
- 社区规划见 [设计说明](COMMUNITY.md)。请勿在 Issue、PR、测试样例或截图中提交真实聊天和密钥。

## 代码入口

[导入与信息替换](docs/import.js) · [本地调停逻辑](docs/mediate.js) · [前端交互](docs/app.js) · [可选模型服务](server.js) · [测试](test)

## 许可与源码

Copyright 2026 Gao Jinxiu · [GNU Affero General Public License v3.0 only](LICENSE)（AGPL-3.0-only）

本版本适用 AGPL 第 3 版。允许商业使用。如果你修改后通过网络向用户提供交互服务，请遵守[第 13 条](https://spdx.org/licenses/AGPL-3.0-only.html)，在显著位置向这些用户免费提供该修改版的对应源码。部署自己的版本时，请把页面底部的源码链接指向实际部署的版本。

本次变更不撤销[首次发布版本](https://github.com/jinxiu0705g/HeHao/blob/119463a5f0ff8e849acca7aa443b8cf0fdf26e48/LICENSE)已经授予的 Apache-2.0 许可。
