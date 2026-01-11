// extensions/si-agent-chat/src/browser/chat-widget.tsx
export const AgentChatPanel = ({ visible }) => {
  const { messages, sendMessage } = useAgentChat();
  
  return visible ? (
    <ChatThread>
      {messages.map(m => (
        <Message 
          key={m.id} 
          text={m.text}
          citations={m.citations}
          onVerify={() => verifyCode(m.code)}
        />
      ))}
      <Composer onSend={sendMessage} />
    </ChatThread>
  ) : null;
};