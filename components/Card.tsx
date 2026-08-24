import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  hover?: boolean;
}

const Card: React.FC<CardProps> = ({ children, className = '', onClick, hover = false }) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl border border-[#EAEFF4] shadow-[0_4px_20px_-2px_rgba(0,0,0,0.05)] transition-all duration-200 ${
        hover ? 'hover:shadow-[0_10px_25px_-3px_rgba(0,0,0,0.08)] hover:-translate-y-0.5' : ''
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

export default Card;
