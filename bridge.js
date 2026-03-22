const { Client, GatewayIntentBits } = require('discord.js');
const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
require('dotenv').config();

const ALLOWED_USER_ID = "484402764672401421"; 
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });

client.on('messageCreate', async (message) => {
    if (message.author.bot || message.author.id !== ALLOWED_USER_ID) return;

    const statusMsg = await message.reply("🛠️ 修正案を作成中...");

    try {
        const files = ['index.html', 'style.css', 'script.js'];
        let context = "【現在のソースコード】\n";
        files.forEach(file => {
            if (fs.existsSync(file)) {
                context += `\n--- ${file} ---\n${fs.readFileSync(file, 'utf8')}\n`;
            }
        });

        const response = await anthropic.messages.create({
           model: "claude-haiku-4-5-20251001",
            max_tokens: 4000,
            system: `あなたはFloorProのコードを直接編集するエンジニアです。
            ファイルを更新したい場合は、必ず以下の形式で返答に含めてください。
            
            [SAVE:ファイル名]
            ここにコードの全文
            [/SAVE]
            
            この形式が含まれている場合、システムが自動でファイルを上書きします。`,
            messages: [{ role: "user", content: `${context}\n\n指示：${message.content}` }],
        });

        const reply = response.content[0].text;

        // --- 自動書き込み処理 ---
        const saveRegex = /\[SAVE:(.+?)\]([\s\S]*?)\[\/SAVE\]/g;
        let match;
        let updatedFiles = [];

        while ((match = saveRegex.exec(reply)) !== null) {
            const fileName = match[1].trim();
            const content = match[2].trim();
            fs.writeFileSync(fileName, content, 'utf8');
            updatedFiles.push(fileName);
        }

        const truncate = (text, max) => text.length > max ? text.slice(0, max - 3) + '...' : text;

        if (updatedFiles.length > 0) {
            const header = `✅ 以下のファイルを直接更新しました！\n・${updatedFiles.join('\n・')}\n\n`;
            const body = reply.replace(saveRegex, '(コードを保存しました)');
            await statusMsg.edit(truncate(header + body, 2000));
        } else {
            await statusMsg.edit(truncate(`✅ 回答:\n\n${reply}`, 2000));
        }

    } catch (e) {
        await statusMsg.edit(`❌ エラー: ${e.message}`);
    }
});

client.login(process.env.DISCORD_TOKEN);
console.log("🚀 自動書き込み機能付きブリッジが起動しました！");