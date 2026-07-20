# Contributing to IMMO-AI

Thank you for your interest in contributing to IMMO-AI! This document provides guidelines and instructions for contributing to the project.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Submitting Changes](#submitting-changes)
- [Reporting Issues](#reporting-issues)

## 🤝 Code of Conduct

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md) to ensure a welcoming and inclusive environment for all contributors.

## 🚀 Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+
- PostgreSQL 14+
- Git

### Setting Up Development Environment

1. **Fork and clone the repository**
   ```bash
   git clone https://github.com/your-username/immobilier-ia.git
   cd immobilier-ia
   ```

2. **Backend setup**
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Frontend setup**
   ```bash
   cd frontend
   npm install
   cp .env.example .env.local
   ```

4. **Database setup**
   ```bash
   cd backend
   alembic upgrade head
   ```

## 🔄 Development Workflow

### Branching Strategy

- `main` - Production-ready code
- `develop` - Integration branch for features
- `feature/*` - New features
- `bugfix/*` - Bug fixes
- `hotfix/*` - Critical production fixes

### Creating a Feature Branch

```bash
git checkout -b feature/your-feature-name
```

### Making Changes

1. Write clean, documented code
2. Add tests for new functionality
3. Ensure all tests pass
4. Update documentation if needed

### Commit Guidelines

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
feat: add semantic search functionality
fix: resolve memory leak in embedding store
docs: update API documentation
style: format code with black
refactor: simplify agent orchestration
test: add unit tests for price estimation
chore: update dependencies
```

**Commit message format:**
```
<type>(<scope>): <subject>

<body>

<footer>
```

Example:
```
feat(agents): add renovation cost estimation

Implement AgentRenovation to estimate renovation costs and ROI.
Includes cost estimation for urgent and optional works.

Closes #123
```

## 📝 Coding Standards

### Backend (Python)

- Follow [PEP 8](https://www.python.org/dev/peps/pep-0008/) style guide
- Use type hints for function signatures
- Write docstrings for all public functions and classes
- Maximum line length: 100 characters
- Use `black` for code formatting
- Use `ruff` for linting

```bash
cd backend
black app/
ruff check app/
```

### Frontend (JavaScript/React)

- Follow [Airbnb JavaScript Style Guide](https://github.com/airbnb/javascript)
- Use functional components with hooks
- Use meaningful component and variable names
- Add JSDoc comments for complex functions
- Use ESLint for linting

```bash
cd frontend
npm run lint
```

### Testing

- Write unit tests for business logic
- Write integration tests for API endpoints
- Aim for >80% code coverage
- Use descriptive test names

```python
# Example test
def test_agent_analyse_quality_score():
    bien = create_test_bien()
    result = await agent_analyse.analyze(bien)
    assert 0 <= result["score_qualite"] <= 10
```

## 📤 Submitting Changes

### Pull Request Process

1. **Update documentation**
   - Update README.md if needed
   - Add/update API documentation
   - Update CHANGELOG.md

2. **Create pull request**
   - Go to GitHub and create a PR
   - Use a descriptive title following commit conventions
   - Reference related issues
   - Add screenshots for UI changes

3. **PR Template**
   ```markdown
   ## Description
   Brief description of changes
   
   ## Type of Change
   - [ ] Bug fix
   - [ ] New feature
   - [ ] Breaking change
   - [ ] Documentation update
   
   ## Testing
   Describe tests performed
   
   ## Checklist
   - [ ] Code follows style guidelines
   - [ ] Tests added/updated
   - [ ] Documentation updated
   - [ ] No merge conflicts
   ```

### Review Process

- Maintainers will review your PR
- Address review comments promptly
- Keep the discussion focused and constructive
- Squash commits if requested before merge

## 🐛 Reporting Issues

### Bug Reports

Use the GitHub issue tracker and include:

- **Title**: Clear, descriptive bug title
- **Description**: Detailed explanation of the bug
- **Steps to reproduce**: Minimal reproduction steps
- **Expected behavior**: What should happen
- **Actual behavior**: What actually happens
- **Environment**: OS, Python/Node versions, browser
- **Screenshots**: If applicable

### Feature Requests

- Use the GitHub issue tracker
- Describe the feature and use case
- Explain why it would be valuable
- Suggest a possible implementation

## 💡 Questions?

If you have questions about contributing:

- Open an issue with the `question` label
- Start a discussion in GitHub Discussions
- Contact maintainers directly

## 📚 Resources

- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [React Documentation](https://react.dev/)
- [SQLAlchemy Documentation](https://docs.sqlalchemy.org/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

---

Thank you for contributing to IMMO-AI! 🎉
