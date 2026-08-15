import React, { useState } from 'react';

export default function SchedulePlanView({ ideas, onSaveIdea, onOpenEditModal, onDeleteIdea }) {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Navigation handlers
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const handleToday = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDateStr(todayStr);
  };

  // Helper to format Date to YYYY-MM-DD
  const formatDateStr = (year, month, day) => {
    const m = String(month + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
  };

  // Days calculations
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

  // Calendar cells generation
  const calendarCells = [];

  // Prev month padding days
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const dateStr = formatDateStr(prevYear, prevMonth, day);
    calendarCells.push({ day, dateStr, isCurrentMonth: false });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatDateStr(currentYear, currentMonth, d);
    calendarCells.push({ day: d, dateStr, isCurrentMonth: true });
  }

  // Next month padding days
  const remainingCells = (7 - (calendarCells.length % 7)) % 7;
  for (let d = 1; d <= remainingCells; d++) {
    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const dateStr = formatDateStr(nextYear, nextMonth, d);
    calendarCells.push({ day: d, dateStr, isCurrentMonth: false });
  }

  // Tasks grouped by date
  const getTasksForDate = (dateStr) => {
    return ideas.filter(idea => idea.dueDate === dateStr);
  };

  // Selected date tasks
  const selectedDateTasks = getTasksForDate(selectedDateStr);
  const unscheduledTasks = ideas.filter(idea => !idea.dueDate);

  // Formatted selected date title
  const formatSelectedDateTitle = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Assign date to an existing unscheduled task
  const handleAssignDate = (idea, dateStr) => {
    onSaveIdea(idea.title, idea.description, idea.status, idea.starred, dateStr, idea.id);
  };

  // Quick toggle status
  const handleToggleTaskStatus = (idea) => {
    const newStatus = idea.status === 'Completed' ? 'In Progress' : 'Completed';
    onSaveIdea(idea.title, idea.description, newStatus, idea.starred, idea.dueDate, idea.id);
  };

  return (
    <div className="schedule-container">
      {/* Calendar Main Section */}
      <div className="schedule-main">
        {/* Navigation Bar */}
        <div className="schedule-header">
          <div className="schedule-month-title">
            <h2 className="month-heading">
              {monthNames[currentMonth]} <span className="year-highlight">{currentYear}</span>
            </h2>
          </div>

          <div className="schedule-controls">
            <button className="btn btn-secondary btn-sm" onClick={handlePrevMonth} title="Previous Month">
              &lt; Prev
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleToday} title="Go to Today">
              Today
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleNextMonth} title="Next Month">
              Next &gt;
            </button>

            {/* Quick Month & Year Selectors */}
            <select
              className="select-filter schedule-select"
              value={currentMonth}
              onChange={(e) => setCurrentMonth(parseInt(e.target.value))}
            >
              {monthNames.map((name, idx) => (
                <option key={idx} value={idx}>{name}</option>
              ))}
            </select>

            <select
              className="select-filter schedule-select"
              value={currentYear}
              onChange={(e) => setCurrentYear(parseInt(e.target.value))}
            >
              {[2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Days of Week Header */}
        <div className="calendar-weekdays">
          {dayNames.map(day => (
            <div key={day} className="weekday-cell">{day}</div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="calendar-grid">
          {calendarCells.map((cell, idx) => {
            const dayTasks = getTasksForDate(cell.dateStr);
            const isToday = cell.dateStr === todayStr;
            const isSelected = cell.dateStr === selectedDateStr;

            return (
              <div
                key={idx}
                className={`calendar-day-cell ${cell.isCurrentMonth ? '' : 'other-month'} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setSelectedDateStr(cell.dateStr)}
              >
                <div className="day-number-row">
                  <span className={`day-number ${isToday ? 'today-pill' : ''}`}>{cell.day}</span>
                  {dayTasks.length > 0 && (
                    <span className="task-count-badge">{dayTasks.length}</span>
                  )}
                </div>

                {/* Day Tasks Preview */}
                <div className="day-tasks-preview">
                  {dayTasks.slice(0, 3).map(task => (
                    <div
                      key={task.id}
                      className={`preview-task-chip status-${task.status.toLowerCase().replace(/\s+/g, '-')}`}
                      title={task.title}
                    >
                      {task.starred && '★ '}
                      {task.title}
                    </div>
                  ))}
                  {dayTasks.length > 3 && (
                    <div className="more-tasks-text">+{dayTasks.length - 3} more</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Date Side Panel */}
      <div className="schedule-sidebar">
        <div className="sidebar-header">
          <div className="selected-date-badge">📅 {formatSelectedDateTitle(selectedDateStr)}</div>
          <button
            className="btn btn-primary btn-sm schedule-add-btn"
            onClick={() => onOpenEditModal({ dueDate: selectedDateStr })}
          >
            + Add Task for Date
          </button>
        </div>

        {/* Scheduled Tasks for Selected Date */}
        <div className="sidebar-section">
          <h4 className="section-title">
            Scheduled Tasks ({selectedDateTasks.length})
          </h4>

          {selectedDateTasks.length === 0 ? (
            <div className="empty-schedule-box">
              <p>No tasks scheduled for this date.</p>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenEditModal({ dueDate: selectedDateStr })}
                style={{ marginTop: '0.5rem' }}
              >
                + Schedule Task Now
              </button>
            </div>
          ) : (
            <div className="scheduled-tasks-list">
              {selectedDateTasks.map(task => (
                <div key={task.id} className="scheduled-task-card">
                  <div className="task-card-top">
                    <input
                      type="checkbox"
                      checked={task.status === 'Completed'}
                      onChange={() => handleToggleTaskStatus(task)}
                      className="task-checkbox"
                      title="Toggle Completed"
                    />
                    <span className={`task-card-title ${task.status === 'Completed' ? 'completed' : ''}`}>
                      {task.starred && <span style={{ color: '#fbbf24', marginRight: '4px' }}>★</span>}
                      {task.title}
                    </span>
                  </div>

                  <div className="task-card-meta">
                    <span className={`status-badge status-${task.status.toLowerCase().replace(/\s+/g, '-')}`}>
                      {task.status}
                    </span>
                    <div className="task-actions-row">
                      <button
                        className="action-btn"
                        title="Edit Task"
                        onClick={() => onOpenEditModal(task)}
                      >
                        ✏️
                      </button>
                      <button
                        className="action-btn"
                        title="Unschedule Date"
                        onClick={() => handleAssignDate(task, '')}
                      >
                        ❌
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Assign Unscheduled Tasks */}
        <div className="sidebar-section unscheduled-section">
          <h4 className="section-title">
            Unscheduled Ideas ({unscheduledTasks.length})
          </h4>
          {unscheduledTasks.length === 0 ? (
            <p className="no-unscheduled-text">All tasks have target dates!</p>
          ) : (
            <div className="unscheduled-tasks-list">
              {unscheduledTasks.slice(0, 5).map(task => (
                <div key={task.id} className="unscheduled-task-row">
                  <span className="unscheduled-title">{task.title}</span>
                  <button
                    className="btn btn-secondary btn-xs"
                    onClick={() => handleAssignDate(task, selectedDateStr)}
                    title={`Schedule for ${selectedDateStr}`}
                  >
                    + Assign Date
                  </button>
                </div>
              ))}
              {unscheduledTasks.length > 5 && (
                <div className="more-unscheduled-note">
                  +{unscheduledTasks.length - 5} more unscheduled tasks available
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
