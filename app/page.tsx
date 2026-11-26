"use client";
import Image from "next/image";
import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import f1Logo from "./assest/f1.svg";
import Bubble from "./components/Bubble";
import LoadingBubble from "./components/LoadingBubble";
import PromptSuggestionRow from "./components/PromptSuggestionRow";

const Home = () => {
  const { messages, sendMessage, status, error } = useChat();
  const [input, setInput] = useState("");

  const isLoading = status === "submitted" || status === "streaming";
  const noMessages = !messages || messages.length === 0;

  const handlePrompt = (promptText: string) => {
    sendMessage({ text: promptText });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    sendMessage({ text: input });
    setInput("");
  };

  return (
    <main>
      <Image src={f1Logo} width={250} alt="f1gpt logo" />
      <section className={noMessages ? "" : "populated"}>
        {noMessages ? (
          <>
            <p className="starter-text">
              The Ultimate place for Formula One super fans! Ask F1GPT anything
              about the fantastic topic of F1 racing and it will come back with
              the most up-to-date answers. We hope you enjoy!
            </p>
            <br />
            <PromptSuggestionRow onPromptClick={handlePrompt} />
          </>
        ) : (
          <>
            {messages.map((message) => (
              <Bubble key={message.id} message={message} />
            ))}
            {status === "submitted" && !error && <LoadingBubble />}
          </>
        )}
        {error && (
          <p style={{ color: "red" }}>Error: {error.message}</p>
        )}
        <form onSubmit={handleSubmit}>
          <input
            className="question-box"
            onChange={(e) => setInput(e.target.value)}
            value={input}
            placeholder="Ask"
          />
          <input type="submit" disabled={isLoading} />
        </form>
      </section>
    </main>
  );
};

export default Home;