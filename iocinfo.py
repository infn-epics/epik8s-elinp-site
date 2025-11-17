import os
import re
import argparse

def extract_ioc_metadata(start_log_path):
    """Extract metadata from start.log file"""
    metadata = {}
    if os.path.exists(start_log_path):
        with open(start_log_path, 'r') as f:
            for line in f:
                if ':' in line:
                    key, value = line.split(':', 1)
                    metadata[key.strip()] = value.strip()
    return metadata

def make_urls_clickable(text):
    """Convert URLs in text to markdown links"""
    url_pattern = r'(https?://[^\s]+)'
    return re.sub(url_pattern, r'[\1](\1)', text)

def main(iocinfo_dir, control_dir):
    """Generate IOC documentation pages"""
    # Get all IOC directories
    ioc_dirs = [d for d in os.listdir(iocinfo_dir) 
                if os.path.isdir(os.path.join(iocinfo_dir, d))]

    for ioc_name in ioc_dirs:
        ioc_path = os.path.join(iocinfo_dir, ioc_name)
        start_log = os.path.join(ioc_path, "start.log")
        
        # Extract metadata
        metadata = extract_ioc_metadata(start_log)
        devgroup = metadata.get('IOC Device Group', 'other')
        ioc_asset = metadata.get('IOC Asset', '')
        
        # Read start.log
        start_log_content = ""
        if os.path.exists(start_log):
            with open(start_log, 'r') as f:
                start_log_content = make_urls_clickable(f.read())
        
        # Find YAML file
        yaml_files = [f for f in os.listdir(ioc_path) if f.endswith('.yaml')]
        yaml_content = ""
        
        if yaml_files:
            yaml_path = os.path.join(ioc_path, yaml_files[0])
            with open(yaml_path, 'r') as f:
                yaml_content = f.read()
        
        # Read st.cmd if present
        stcmd_content = ""
        stcmd_path = os.path.join(ioc_path, "st.cmd")
        if os.path.exists(stcmd_path):
            with open(stcmd_path, 'r') as f:
                stcmd_content = f.read()
        
        # Read pvlist.txt
        pvlist_content = ""
        pv_count = 0
        pvlist_path = os.path.join(ioc_path, "pvlist.txt")
        if os.path.exists(pvlist_path):
            with open(pvlist_path, 'r') as f:
                pvlist_content = f.read()
                pv_count = len([line for line in pvlist_content.strip().split('\n') if line.strip()])
        
        # Generate markdown file
        md_path = os.path.join(control_dir, f"{ioc_name}.md")
        
        # Build navigation links
        nav_links = []
        if ioc_asset:
            nav_links.append(f"- [IOC Asset Documentation]({ioc_asset})")
        nav_links.append("- [Start Log](#startlog)")
        if yaml_content:
            nav_links.append("- [Configuration (YAML)](#yaml)")
        if stcmd_content:
            nav_links.append("- [EPICS st.cmd](#stcmd)")
        if pvlist_content:
            nav_links.append(f"- [Process Variables ({pv_count})](#pvlist)")
        
        yaml_section = ""
        if yaml_content:
            yaml_section = f"""
## Configuration (YAML) {{#yaml}}

```yaml
{yaml_content}
```
"""
        
        stcmd_section = ""
        if stcmd_content:
            stcmd_section = f"""
## EPICS st.cmd {{#stcmd}}

```bash
{stcmd_content}
```
"""
        
        pvlist_section = ""
        if pvlist_content:
            pvlist_section = f"""
## Process Variables ({pv_count}) {{#pvlist}}

```text
{pvlist_content}
```
"""
        
        md_content = f"""---
title: "{ioc_name}"
linkTitle: "{ioc_name}"
weight: 10
devgroup: "{devgroup}"
---

## Quick Navigation

{chr(10).join(nav_links)}

## Start Log {{#startlog}}

```
{start_log_content}
```
{yaml_section}{stcmd_section}{pvlist_section}
"""
        
        with open(md_path, 'w') as f:
            f.write(md_content)
        
        asset_info = f" | Asset: {ioc_asset[:40]}..." if ioc_asset else ""
        print(f"Updated: {md_path} (PVs: {pv_count}){asset_info}")

    print("Done!")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Generate IOC documentation pages from iocinfo directory')
    parser.add_argument('--iocinfo-dir', default='static/iocinfo',
                        help='Directory containing IOC information (default: static/iocinfo)')
    parser.add_argument('--control-dir', default='content/control',
                        help='Output directory for control documentation (default: content/control)')
    
    args = parser.parse_args()
    main(args.iocinfo_dir, args.control_dir)
