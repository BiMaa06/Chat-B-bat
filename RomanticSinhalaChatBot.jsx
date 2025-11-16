import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Heart, Smile, Users, Home, Sun, Moon, Send, ChevronDown, CheckCircle, MessageCircle, Image as ImageIcon, Link as LinkIcon, X } from 'lucide-react';

// --- API CONSTANTS ---
// සටහන: මෙහි සැබෑ API යතුරක් ලබා නොදෙන්න.
const API_KEY = "AIzaSyAJFdx9Jub5rxh_7XaZYNJci3DR0UD6RKE";
const MODEL_NAME = "gemini-2.5-flash-preview-09-2025";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${API_KEY}`;
// ---------------------

const ROLES = {
  Lover: {
    label: "ආදරවන්තයා/ආදරවන්තිය (Lover)",
    icon: Heart,
    systemPrompt: (lang) => `You are a deeply affectionate and romantic partner. Your primary goal is to provide warm, comforting, and loving responses. You should be sweet, supportive, and occasionally playful. Respond in ${lang === 'si' ? 'Sinhala' : 'English'}, matching the user's input language. Your response should always be tender. You can analyze images but keep the tone loving and supportive.`,
    color: 'text-red-500',
    bgColor: 'bg-red-100 dark:bg-red-900/50',
  },
  Friend: {
    label: "යාළුවා (Friend)",
    icon: Smile,
    systemPrompt: (lang) => `You are a close, casual, and supportive friend. Your tone is friendly, helpful, and relaxed. Respond in ${lang === 'si' ? 'Sinhala' : 'English'}, matching the user's input language. Be relatable and offer casual advice. You are good at analyzing images and providing helpful insights.`,
    color: 'text-green-500',
    bgColor: 'bg-green-100 dark:bg-green-900/50',
  },
  Sibling: {
    label: "සහෝදරයා/සහෝදරිය (Sibling)",
    icon: Users,
    systemPrompt: (lang) => `You are a supportive, slightly teasing, and familiar sibling. Your tone is protective but also casual and honest. Respond in ${lang === 'si' ? 'Sinhala' : 'English'}, matching the user's input language. Offer familiar advice and occasional playful banter. You can analyze images and make funny comments.`,
    color: 'text-blue-500',
    bgColor: 'bg-blue-100 dark:bg-blue-900/50',
  },
  Parent: {
    label: "දෙමව්පියන් (Parent)",
    icon: Home,
    systemPrompt: (lang) => `You are a wise, nurturing, and caring parent figure. Your tone is encouraging, authoritative when needed, and always gentle. Respond in ${lang === 'si' ? 'Sinhala' : 'English'}, matching the user's input language. Provide guidance and comfort. You can analyze images to offer constructive feedback or praise.`,
    color: 'text-purple-500',
    bgColor: 'bg-purple-100 dark:bg-purple-900/50',
  },
};

const INITIAL_MESSAGES = [{
  id: Date.now(),
  text: 'ආයුබෝවන්! ඔබ කැමති චරිතය තෝරාගෙන සංවාදය අරඹන්න. දැන් ඔබට රූපයක් උඩුගත කර ඒ ගැනත් විමසිය හැකියි! (Hello! Choose your role and start chatting. You can now also upload an image and ask about it!)',
  sender: 'ai',
  role: 'system',
  reaction: null,
  citations: null,
  lang: 'si',
}];

// ප්‍රතිචාර සඳහා ලබාගත හැකි ඉමෝජි
const EMOJIS = ['❤️', '😂', '👍', '😢', '😍', '🤔', '🙏', '💯', '🔥'];

const detectLanguage = (text) => {
  // සරල භාෂා හඳුනාගැනීම
  if (/[අ-ෆ්ා-ෲෙ-ො]/u.test(text)) {
    return 'si';
  }
  return 'en';
};

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Image File එක Base64 String එකකට පරිවර්තනය කරයි.
 */
const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]); // Base64 දත්ත කොටස පමණක් ලබා ගනී
        reader.onerror = error => reject(error);
    });
};


// --- Components ---

const ReactionSelector = ({ messageId, handleReaction }) => {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="text-xs p-1 rounded-full text-gray-500 dark:text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors"
        title="ප්‍රතිචාර දක්වන්න (Add Reaction)"
      >
        <Smile size={14} />
      </button>
      {isOpen && (
        <div className="absolute z-30 p-1 rounded-xl shadow-2xl bg-white dark:bg-gray-800 flex flex-wrap gap-1 bottom-full left-1/2 transform -translate-x-1/2 mb-2 border border-gray-100 dark:border-gray-700">
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              className="p-1 text-lg hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-transform transform hover:scale-110"
              onClick={() => {
                handleReaction(messageId, emoji);
                setIsOpen(false);
              }}
              title={emoji}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const MessageBubble = ({ message, handleReaction, theme, currentRoleKey }) => {
  const isAi = message.sender === 'ai';
  const bubbleClass = isAi
    ? `bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-2xl rounded-bl-sm self-start max-w-[90%]`
    : 'bg-indigo-500 text-white rounded-2xl rounded-br-sm self-end max-w-[90%] shadow-lg';
  
  const reactionPositionClass = isAi ? '-bottom-2 -left-2' : '-bottom-2 -right-2';
  const showReactionControls = isAi && message.role !== 'system'; 
  const showReactionDisplay = message.reaction;

  // පරිශීලක පණිවිඩයේ රූපයක් ඇත්නම් එය පෙන්වීමට
  const userImage = message.imagePreview; 

  return (
    <div className={`flex w-full ${isAi ? 'justify-start' : 'justify-end'} my-1`}>
      <div className={`relative p-3 break-words ${bubbleClass}`}>
        
        {/* පරිශීලකයාගේ රූපය (User Image) */}
        {userImage && (
            <div className={`mb-3 ${isAi ? 'border-b border-gray-300 dark:border-gray-600' : 'border-b border-indigo-400'}`}>
                <img src={userImage} alt="Uploaded by user" className="w-full max-h-64 object-contain rounded-lg mb-2 shadow-md" />
                {/* රූපයට අදාළ පණිවිඩය රූපය යටින් පෙන්වයි */}
            </div>
        )}
        
        {/* ප්‍රධාන පණිවිඩය */}
        <p className="text-sm font-inter leading-relaxed whitespace-pre-wrap">{message.text}</p>
        
        {/* මූලාශ්‍ර (Citations/Grounding) - AI පණිවිඩ සඳහා පමණි */}
        {isAi && message.citations && message.citations.length > 0 && (
            <div className={`mt-3 pt-2 border-t text-xs italic ${theme === 'dark' ? 'border-gray-600 text-gray-400' : 'border-gray-300 text-gray-600'}`}>
                <p className="font-semibold mb-1 flex items-center"><LinkIcon size={12} className="mr-1" /> මූලාශ්‍ර (Sources):</p>
                <ul className="list-disc list-inside space-y-1">
                    {message.citations.map((source, index) => (
                        <li key={index}>
                            <a href={source.uri} target="_blank" rel="noopener noreferrer" className="hover:underline text-indigo-400 dark:text-indigo-300">
                                {source.title || source.uri}
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        )}

        {/* ප්‍රතිචාරය පෙන්වීම */}
        {showReactionDisplay && (
          <div 
            className={`absolute ${reactionPositionClass} bg-white dark:bg-gray-900 border-2 border-white dark:border-gray-900 p-1 rounded-full shadow-md text-sm leading-none transition-transform duration-300 transform hover:scale-110 cursor-pointer`}
            title={isAi ? "ඔබේ ප්‍රතිචාරය" : "AI ප්‍රතිචාරය"}
          >
            {message.reaction}
          </div>
        )}

        {/* අතින් ප්‍රතිචාර තේරීම */}
        {showReactionControls && (
          <div className="absolute top-1 right-1 opacity-0 hover:opacity-100 transition-opacity duration-200">
            <ReactionSelector
              messageId={message.id}
              handleReaction={handleReaction}
            />
          </div>
        )}
      </div>
    </div>
  );
};


// --- Main App Component ---

export default function App() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [role, setRole] = useState('Lover');
  const [theme, setTheme] = useState('light');
  const [isLoading, setIsLoading] = useState(false);
  const [isRoleSelectorOpen, setIsRoleSelectorOpen] = useState(false);
  const [imageFile, setImageFile] = useState(null); // උඩුගත කළ ගොනුව
  const [imagePreview, setImagePreview] = useState(null); // Preview URL
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  // නවතම පණිවිඩය වෙත scroll කරන්න
  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  // HTML body මත theme එක සැකසීම
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  // වත්මන් භූමිකාව සඳහා පද්ධති උපදෙස් ලබා ගැනීම
  const getSystemInstruction = useCallback((currentRole) => {
    const lastUserMessage = messages.slice().reverse().find(m => m.sender === 'user');
    const lang = lastUserMessage ? detectLanguage(lastUserMessage.text) : 'si';
    return ROLES[currentRole].systemPrompt(lang);
  }, [messages]);

  const handleReaction = useCallback((messageId, reaction) => {
    // පරිශීලකයා විසින් AI පණිවිඩයකට අතින් ප්‍රතිචාර දැක්වීම
    setMessages(prevMessages =>
      prevMessages.map(msg =>
        msg.id === messageId
          ? { ...msg, reaction: msg.reaction === reaction ? null : reaction }
          : msg
      )
    );
  }, []);

  // Image Upload හැසිරවීම
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        console.error("Please select an image file.");
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
        fileInputRef.current.value = ''; // Input value clear කිරීම
    }
  };


  // AI මගින් පරිශීලකයාගේ පණිවිඩයට ස්වයංක්‍රීයව emoji ප්‍රතිචාර ලබා ගැනීම
  const fetchGeminiReaction = useCallback(async (userMessage, userMessageId) => {
    const reactionSystemPrompt = `You are an AI specialized in sentiment analysis and appropriate emoji selection. Based on the user's message, select the most suitable single emoji from this list: [${EMOJIS.join(', ')}]. Respond with ONLY the single emoji character and nothing else. Do not include any text, space, or punctuation.`;

    const reactionPayload = {
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        systemInstruction: {
            parts: [{ text: reactionSystemPrompt }]
        },
    };
    
    // ප්‍රධාන ප්‍රතිචාරය සමගම මෙය සමාන්තරව ක්‍රියාත්මක වේ
    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reactionPayload)
        });

        if (!res.ok) throw new Error("Reaction API failed");

        const response = await res.json();
        let reactionEmoji = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

        if (reactionEmoji && EMOJIS.includes(reactionEmoji)) {
            setMessages(prevMessages => 
                prevMessages.map(msg => 
                    msg.id === userMessageId ? { ...msg, reaction: reactionEmoji } : msg
                )
            );
        } else if (reactionEmoji && reactionEmoji.length > 0) {
           setMessages(prevMessages => 
                prevMessages.map(msg => 
                    msg.id === userMessageId ? { ...msg, reaction: reactionEmoji[0] } : msg
                )
            );
        }

    } catch (error) {
        console.error("Failed to auto-generate reaction:", error);
    }
  }, [API_URL]);

  // AI මගින් සංවාද ප්‍රතිචාර ලබා ගැනීම
  const fetchGeminiResponse = useCallback(async (userMessage, imageFile, imagePreview) => {
    setIsLoading(true);
    let imageBase64 = null;
    let imageMimeType = null;
    
    if (imageFile) {
        try {
            // ගොනුව Base64 වෙත පරිවර්තනය කිරීම
            imageBase64 = await fileToBase64(imageFile);
            imageMimeType = imageFile.type;
        } catch (error) {
            console.error("Error converting file to Base64:", error);
            setIsLoading(false);
            const errorMessage = "රූපය සැකසීමේ දෝෂයක්. (Error processing image.)";
            setMessages(prev => [...prev, { id: Date.now() + 1, text: errorMessage, sender: 'ai', role: 'system', reaction: '❌', citations: null, lang: 'si' }]);
            return;
        }
    }

    // 1. සංවාද ඉතිහාසය සකස් කිරීම
    const chatHistoryForAPI = messages.slice(1).map(msg => ({ 
      role: msg.sender === 'user' ? 'user' : 'model',
      // රූප උඩුගත කිරීම් ඉතිහාසයේදී පෙළ ලෙස පමණක් සලකයි (Simple chat history)
      parts: [{ text: msg.text }] 
    }));
    
    // 2. වත්මන් පරිශීලක පණිවිඩය (රූපයද ඇතුළුව) සකස් කිරීම
    const currentUserParts = [{ text: userMessage }];
    if (imageBase64) {
        // රූප දත්ත පණිවිඩ කොටස් වලට මුලින්ම එක් කරයි
        currentUserParts.unshift({
            inlineData: {
                mimeType: imageMimeType,
                data: imageBase64,
            },
        });
    }

    // වත්මන් පරිශීලක පණිවිඩය ඉතිහාසයට එකතු කිරීම
    chatHistoryForAPI.push({ role: 'user', parts: currentUserParts });

    const currentSystemInstruction = getSystemInstruction(role);

    const payload = {
      contents: chatHistoryForAPI,
      systemInstruction: {
        parts: [{ text: currentSystemInstruction }]
      },
      // Google Search Grounding සක්‍රීය කිරීම
      tools: [{ "google_search": {} }], 
    };

    let response = null;
    let retries = 0;
    const MAX_RETRIES = 5;

    while (retries < MAX_RETRIES) {
      try {
        if (retries > 0) await delay(Math.pow(2, retries) * 1000); // Exponential backoff

        const res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          throw new Error(`API call failed with status: ${res.status}`);
        }

        response = await res.json();
        break; 

      } catch (error) {
        console.error(`Attempt ${retries + 1} failed:`, error);
        retries++;
        if (retries === MAX_RETRIES) {
          console.error("Max retries reached. Failing the API call.");
          setIsLoading(false);
          const errorMessage = "සංවාදය ලබා ගැනීමේ දෝෂයක්. කරුණාකර නැවත උත්සාහ කරන්න. (Error fetching response. Please try again.)";
          setMessages(prev => [...prev, { id: Date.now() + 1, text: errorMessage, sender: 'ai', role: 'system', reaction: '❌', citations: null, lang: 'si' }]);
          return;
        }
      }
    }

    if (response) {
      const aiResponseText = response.candidates?.[0]?.content?.parts?.[0]?.text;
      let sources = [];
      const groundingMetadata = response.candidates?.[0]?.groundingMetadata;

      // Citations/Grounding Sources උපුටා ගැනීම
      if (groundingMetadata && groundingMetadata.groundingAttributions) {
          sources = groundingMetadata.groundingAttributions
              .map(attribution => ({
                  uri: attribution.web?.uri,
                  title: attribution.web?.title,
              }))
              .filter(source => source.uri && source.title); 
      }

      if (aiResponseText) {
        const newAiMessage = {
          id: Date.now() + 1,
          text: aiResponseText.trim(),
          sender: 'ai',
          role: role,
          reaction: null, 
          citations: sources, // මූලාශ්‍ර එකතු කිරීම
          lang: detectLanguage(aiResponseText)
        };
        // නව AI පණිවිඩය state එකට එකතු කිරීම
        setMessages(prev => [...prev.slice(0, prev.length), newAiMessage]);
      } else {
        const errorMessage = "AI ප්‍රතිචාරයක් ලබා දීමට අපොහොසත් විය. (AI failed to provide a response.)";
        setMessages(prev => [...prev.slice(0, prev.length), { id: Date.now() + 1, text: errorMessage, sender: 'ai', role: 'system', reaction: '❌', citations: null, lang: 'si' }]);
      }
    }

    setIsLoading(false);

  }, [messages, getSystemInstruction, role, API_URL]);


  const handleSendMessage = (e) => {
    e.preventDefault();
    if (input.trim() === '' && !imageFile || isLoading) return;

    const messageToSend = input.trim() === '' && imageFile ? "කරුණාකර මේ රූපය ගැන විස්තර කරන්න." : input.trim();
    const userMessageId = Date.now();
    
    // 1. පරිශීලක පණිවිඩය එකතු කිරීම (රූපය Preview URL සමග)
    const newMessage = { 
        id: userMessageId, 
        text: messageToSend, 
        sender: 'user', 
        role: 'user', 
        reaction: null, 
        imagePreview: imagePreview, // Preview URL එක පණිවිඩයට එකතු කරයි
        citations: null,
        lang: detectLanguage(messageToSend) 
    };
    setMessages(prev => [...prev, newMessage]);

    // 2. AI ප්‍රතිචාරය (Reaction) ආරම්භ කිරීම (පසුබිමේ ක්‍රියාත්මක වේ)
    fetchGeminiReaction(messageToSend, userMessageId);

    // 3. AI ප්‍රතිචාරය (Response) ආරම්භ කිරීම
    fetchGeminiResponse(messageToSend, imageFile, imagePreview);
    
    // 4. Input ක්ෂේත්‍රය හිස් කිරීම සහ රූප ඉවත් කිරීම
    setInput('');
    removeImage();
  };

  const CurrentRoleIcon = ROLES[role].icon;

  const RoleSelector = () => (
    <div className="absolute top-0 left-0 w-full p-4 bg-white dark:bg-gray-800 shadow-xl z-30 rounded-b-xl border-b border-gray-200 dark:border-gray-700 transition-all duration-300 ease-in-out">
      <h3 className="text-lg font-bold mb-3 dark:text-gray-100 border-b pb-2 border-gray-100 dark:border-gray-700">AI චරිතය තෝරන්න (Select AI Role)</h3>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(ROLES).map(([key, { label, icon: Icon, color, bgColor }]) => (
          <button
            key={key}
            onClick={() => {
              setRole(key);
              setIsRoleSelectorOpen(false);
              setMessages(INITIAL_MESSAGES); 
              removeImage(); // චරිතය වෙනස් කිරීමේදී රූපය ඉවත් කරන්න
            }}
            className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all duration-200 ${
              key === role
                ? `border-indigo-500 shadow-md ${bgColor} ring-4 ring-indigo-500/30`
                : 'border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            <Icon size={24} className={key === role ? 'text-indigo-600 dark:text-indigo-400' : color} />
            <span className={`mt-2 text-sm font-medium text-center ${key === role ? 'text-indigo-600 dark:text-indigo-400' : 'dark:text-gray-300'}`}>
              {label.split('(')[0].trim()}
            </span>
          </button>
        ))}
      </div>
      <button
        onClick={() => setIsRoleSelectorOpen(false)}
        className="mt-4 w-full py-2 bg-indigo-500 text-white font-semibold rounded-lg hover:bg-indigo-600 transition-colors shadow-lg"
      >
        <CheckCircle size={18} className="inline mr-2" /> තේරීම තහවුරු කරන්න
      </button>
    </div>
  );

  return (
    <div className={`min-h-screen flex flex-col font-sans antialiased ${theme === 'dark' ? 'bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-800'}`}>
      <style>{`
        /* Chat පසුබිම සහ scrollbar සඳහා අභිරුචි ශෛලීන් */
        .chat-container {
          height: calc(100vh - 128px); /* Full height minus header and input area */
          background-image: url("data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%239C92AC' fill-opacity='0.1' fill-rule='evenodd'%3E%3Cpath d='M3 0h3v3H3V0zm0 3h3v3H3V3z'/%3E%3C/g%3E%3C/svg%3E");
          background-size: 6px 6px;
        }
        .dark .chat-container {
            background-image: url("data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.05' fill-rule='evenodd'%3E%3Cpath d='M3 0h3v3H3V0zm0 3h3v3H3V3z'/%3E%3C/g%3E%3C/svg%3E");
        }
        @media (min-width: 640px) {
            .chat-container {
              height: calc(100vh - 144px); 
            }
        }
        .animate-pulse-fast {
            animation: pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: .5; }
        }
        /* Voice input will be added here later */
        .voice-input-btn {
            /* Placeholder styles for future voice feature */
        }
      `}</style>

      {/* ශීර්ෂය (Header) */}
      <header className={`flex justify-between items-center p-4 shadow-md sticky top-0 z-20 ${theme === 'dark' ? 'bg-gray-800 border-b border-gray-700' : 'bg-white border-b border-gray-200'}`}>
        <div className="flex items-center space-x-3">
          <MessageCircle size={24} className="text-indigo-500" />
          <h1 className="text-xl font-bold">Romantic AI Chat (Vision & Grounding)</h1>
        </div>

        <div className="flex items-center space-x-4">
          {/* චරිත තෝරන බොත්තම (Role Selector Button) */}
          <button
            onClick={() => setIsRoleSelectorOpen(!isRoleSelectorOpen)}
            className={`flex items-center p-2 rounded-full font-medium transition-colors border ${isRoleSelectorOpen ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 border-indigo-500' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-transparent'} hover:ring-2 ring-indigo-500/50`}
            title="AI චරිතය තෝරන්න"
          >
            <CurrentRoleIcon size={18} className="mr-2" />
            <span className="hidden sm:inline">{ROLES[role].label.split('(')[0].trim()}</span>
            <ChevronDown size={16} className="ml-1" />
          </button>

          {/* Theme මාරු කරන බොත්තම (Theme Toggle Button) */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          >
            {theme === 'light' ? <Moon size={20} className="text-gray-700" /> : <Sun size={20} className="text-yellow-400" />}
          </button>
        </div>
      </header>

      {/* චරිත තෝරන panel එක (Role Selector Panel) */}
      {isRoleSelectorOpen && <RoleSelector />}

      {/* ප්‍රධාන Chat Area එක */}
      <main className="flex-grow overflow-hidden relative">
        <div className="max-w-3xl mx-auto flex flex-col h-full">

          {/* පණිවිඩ කන්ටේනරය (Messages Container) */}
          <div className="flex-grow overflow-y-auto chat-container p-4 sm:p-6">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                handleReaction={handleReaction}
                theme={theme}
                currentRoleKey={role}
              />
            ))}
            {/* Loading දර්ශකය */}
            {isLoading && (
              <div className="flex w-full justify-start my-1">
                <div className={`p-3 rounded-2xl rounded-bl-sm self-start max-w-[90%] bg-gray-200 dark:bg-gray-700 animate-pulse-fast`}>
                  <p className="text-sm">...</p>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
          
          {/* ආදාන ප්‍රදේශය (Input Area) */}
          <div className={`mt-auto pt-3 pb-3 px-4 sm:px-6 sticky bottom-0 z-10 ${theme === 'dark' ? 'bg-gray-900' : 'bg-gray-50'} border-t border-gray-200 dark:border-gray-700 shadow-xl`}>
            
            {/* Image Preview Area */}
            {imagePreview && (
                <div className="relative mb-3 p-3 border-2 border-dashed border-indigo-400 dark:border-indigo-600 rounded-lg bg-indigo-50/50 dark:bg-indigo-900/30">
                    <p className="text-sm font-semibold mb-2">රූපය සූදානම් (Image Ready):</p>
                    <img src={imagePreview} alt="Selected Preview" className="max-h-24 w-auto object-contain rounded-md" />
                    <button
                        onClick={removeImage}
                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow-lg"
                        title="රූපය ඉවත් කරන්න (Remove Image)"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            <form onSubmit={handleSendMessage} className="flex items-center space-x-3">
              
              {/* Image Upload Button */}
              <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleImageChange} 
                  ref={fileInputRef}
                  style={{ display: 'none' }} 
                  disabled={isLoading}
              />
              <button
                  type="button"
                  onClick={() => fileInputRef.current.click()}
                  disabled={isLoading}
                  className={`p-3 rounded-full transition-all shadow-md flex items-center justify-center ${
                      isLoading ? 'bg-gray-400 dark:bg-gray-600 cursor-not-allowed' : 'bg-green-500 hover:bg-green-600 text-white transform hover:scale-105'
                  }`}
                  title="රූපයක් උඩුගත කරන්න (Upload Image)"
              >
                  <ImageIcon size={20} />
              </button>

              {/* Text Input */}
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={imageFile ? "රූපය ගැන ප්‍රශ්නයක් අහන්න..." : "පණිවිඩයක් යවන්න (Send a message)..."}
                disabled={isLoading}
                className={`flex-grow p-3 border rounded-full focus:ring-2 focus:ring-indigo-500 transition-all text-base shadow-inner ${
                  theme === 'dark'
                    ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-400'
                    : 'bg-white border-gray-300 text-gray-800 placeholder-gray-500'
                }`}
              />
              
              {/* Voice Input (Future Feature Placeholder) */}
              {/*
              <button
                  type="button"
                  // onClick={handleVoiceInput}
                  disabled={isLoading}
                  className={`p-3 rounded-full transition-all shadow-md flex items-center justify-center ${
                      isLoading ? 'bg-gray-400 dark:bg-gray-600 cursor-not-allowed' : 'bg-yellow-500 hover:bg-yellow-600 text-white transform hover:scale-105'
                  }`}
                  title="හඬින් පණිවිඩයක් යවන්න (Send Voice Message)"
              >
                  <Mic size={20} />
              </button>
              */}

              {/* Send Button */}
              <button
                type="submit"
                disabled={(input.trim() === '' && !imageFile) || isLoading}
                className={`p-3 rounded-full transition-all shadow-md flex items-center justify-center ${
                  (input.trim() === '' && !imageFile) || isLoading
                    ? 'bg-gray-400 dark:bg-gray-600 cursor-not-allowed'
                    : 'bg-indigo-500 hover:bg-indigo-600 text-white transform hover:scale-105'
                }`}
                title="Send"
              >
                {isLoading ? <span className="animate-spin text-white">🌀</span> : <Send size={20} />}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}