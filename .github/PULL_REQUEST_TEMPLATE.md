## Summary
<!-- Briefly describe what changed and why. -->

## Type of Change
- [ ] Exhibitor addition / update
- [ ] News / content / policy update
- [ ] Pricing / deadline / schedule update
- [ ] Layout, design, accessibility, or engineering change

## Verification Checklist
- [ ] `python3 scripts/validate_site.py` passes with zero errors
- [ ] `hugo --panicOnWarning --gc --minify --environment production` passes with zero warnings
- [ ] All external links use `https://`
- [ ] New images are compressed (`< 500 KB`) and use kebab-case filenames (no spaces)
- [ ] Checked desktop and mobile (`390px`) layout locally (if visual changes were made)
