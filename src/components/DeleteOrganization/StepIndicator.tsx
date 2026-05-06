import React from 'react';
import { Check } from 'lucide-react';

interface StepInfo {
  number: number;
  title: string;
  description?: string;
  completed?: boolean;
  error?: boolean;
}

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  steps: StepInfo[];
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  currentStep,
  totalSteps,
  steps,
}) => {
  return (
    <nav aria-label="Deletion steps" role="navigation">
      <ol className="flex items-center justify-between">
        {steps.map((step, index) => {
          const isActive = step.number === currentStep;
          const isCompleted = step.number < currentStep;
          const isError = step.error;

          return (
            <li
              key={step.number}
              className="flex items-center flex-1"
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Step ${step.number} of ${totalSteps}: ${step.title}`}
            >
              <div className="flex items-center">
                <div
                  className={`
                    flex items-center justify-center w-8 h-8 rounded-full border-2 text-sm font-medium
                    ${isActive 
                      ? 'border-blue-600 bg-blue-600 text-white' 
                      : isCompleted 
                        ? 'border-green-600 bg-green-600 text-white'
                        : isError
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-gray-300 bg-white text-gray-500'
                    }
                  `}
                  aria-hidden="true"
                >
                  {isCompleted ? (
                    <Check size={16} />
                  ) : isError ? (
                    '!'
                  ) : (
                    step.number
                  )}
                </div>
                
                <div className="ml-3 hidden sm:block">
                  <p className={`text-sm font-medium ${
                    isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : isError ? 'text-red-600' : 'text-gray-500'
                  }`}>
                    {step.title}
                  </p>
                  {step.description && (
                    <p className="text-xs text-gray-500">{step.description}</p>
                  )}
                </div>
              </div>
              
              {/* Connector line */}
              {index < steps.length - 1 && (
                <div 
                  className={`
                    flex-1 h-0.5 mx-4
                    ${isCompleted ? 'bg-green-600' : 'bg-gray-300'}
                  `}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
      
      {/* Mobile-only step titles */}
      <div className="sm:hidden mt-4">
        <p className="text-sm font-medium text-gray-900">
          Step {currentStep} of {totalSteps}: {steps[currentStep - 1]?.title}
        </p>
        {steps[currentStep - 1]?.description && (
          <p className="text-xs text-gray-500 mt-1">
            {steps[currentStep - 1].description}
          </p>
        )}
      </div>
    </nav>
  );
};
