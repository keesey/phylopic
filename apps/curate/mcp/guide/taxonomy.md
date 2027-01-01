# Revising the taxonomy

PhyloPic has one tree. Each node has one parent, a canonical name, and any number of other names and external links. The tree should follow current evidence about phylogeny while remaining useful for finding images. Every revision needs a reason and at least one source.

Changes here affect every descendant and every image of them. Propose the smallest change that fixes the problem, and list what it will move.

## Nomenclature

**Favor the PhyloCode (ICPN) above the other codes.** If a clade name has been established under it, use that name with its phylogenetic definition, even if a rank-based code or a database prefers another name or applies the same name to a different group. Keep the other names of the same clade as synonyms. The one exception is for total clades, which always use panclade names, as described below.

- Look for the name in [RegNum](https://www.phyloregnum.org/), the PhyloCode's registry, and in _Phylonyms_ (2020), which established many widely used names. Cite the definition. A phylogenetic definition published elsewhere is useful evidence, but does not by itself establish a name under the PhyloCode.
- Apply the definition to a current phylogeny to find which node the name belongs to. The definition fixes the name, not the list of members, so the members may change as the phylogeny does.
- The PhyloCode does not govern the names of species or of anything below them. Use the rank-based codes for those, and for clades with no name established under the PhyloCode.

Among the rank-based codes, which one applies depends on the organism:

| Organisms                | Code                                    |
| ------------------------ | --------------------------------------- |
| Animals                  | ICZN                                    |
| Algae, fungi, and plants | ICNafp, and ICNCP for cultivated plants |
| Bacteria and archaea     | ICNP                                    |
| Viruses                  | ICVCN                                   |

Under these codes:

- The oldest available name usually has priority, but codes protect some later names. Follow current usage in specialist literature instead of applying priority yourself.
- The same name may be used under different codes for unrelated taxa. Distinguish them by authorship.
- In zoology, parentheses around the author mean that the species was first placed in another genus. Do not add or remove them without checking the original combination.

### Definitions

A name can refer to different clades in different works. Before moving anything, find out which is meant:

- A **crown** clade is the last common ancestor of living members, with all its descendants.
- A **total** clade is everything closer to that crown than to any other living group. See _Total clades_, below.
- Many ranked names have no phylogenetic definition, only a type. Say how the source uses the name.
- If the name is established under the PhyloCode, its definition there decides which clade is meant.

If a fossil falls outside a crown clade, it may belong in the total clade instead.

**Use neontological names for crown clades,** as the PhyloCode recommends. A name is neontological if it was not originally based on fossils, even in part. Many sources use these names more broadly, so check where each extinct taxon belongs instead of copying its parent from a database or a contributor.

- **The only exception** is a name that is defined otherwise under the PhyloCode, such as _Amphibia_. Follow its definition.
- For example, _Canidae_ is only the crown clade. _Hesperocyonidae_ and _Borophagidae_, which most sources treat as subfamilies of it, are full families outside it, in `pan-Canidae`.

### Total clades

**Always use a panclade name as the canonical name of a total clade,** even if it is informal. This comes before every other rule about names, including the preference for names established under the PhyloCode.

- **Formal:** if a panclade name is established under the PhyloCode, use it, with a capital: `Pan-Testudines`.
- **Informal:** otherwise, add a lowercase `pan-` to the name of the crown clade: `pan-Canidae`. It does not need to have been published.
- Keep any other name for the total clade as a synonym, even if it is better known or is itself established under the PhyloCode. First make sure that it refers to the total clade, and not to a slightly smaller or larger group.
- Use these names only for total clades. The rest of the name must be that of the crown clade, so there is no panclade name for a group that is entirely extinct.

### Ranks

Ranks are not stored as such and do not determine placement. Do not add a node only to fill a rank, and do not remove one only because it has no rank.

- **Variants** (breeds, cultivars, color forms): a child of the species or subspecies, named by its common name, in the plural for breeds: `Tibetan terriers`.
- **Subspecies:** a child of its species. Create one only if the image is identified to it and it is currently recognized. The one with the same name as the species, such as `Canis familiaris familiaris`, is a separate node. **A subspecies is not a synonym of its species, unless it is the only one.** Some databases list trinomials as synonyms of binomials even if there are several subspecies, but PhyloPic does not. In that case, do not add a trinomial to the names of a species' node, or link a subspecies' identifier to it. For an only subspecies, see _Ranked taxa with the same content_, below.
- **Species:** follow the current specialist checklist for the group.
- **Hybrids:** a node has one parent, so place a hybrid under the smallest clade that contains both parent species. Some existing ones are under the parent species that was considered primary. Suggest moving one if you come across it.
- **Species groups and complexes:** acceptable if named in the literature. Prefer clades to groups based only on similarity.
- **Genera:** changing a genus changes the canonical name of its species. Keep the old combination as a synonym.
- **Species with no certain genus:** follow the PhyloCode, and use the name of another clade that contains the species as its praenomen, in place of a genus. This is usually the smallest one: `Canini adoxus`. Keep the combinations with genera as synonyms, such as `Eucyon adoxus (Martin 1973)`.
- **Subgenera:** written as `Canis (Canis)`. These and other clades within a genus are useful where the genus is large.
- **Families, and tribes, subfamilies, and superfamilies:** in zoology these share a type genus and a standard ending. A change in ending may be only a change of rank, not a different clade.
- **Above families:** names vary the most here. Use the PhyloCode definition if there is one. Otherwise, match by content, not by name.

## Hierarchy

- **No cycles.** A node cannot be its own ancestor. The API refuses this, but check long moves by reading the lineage of the new parent.
- **Descendants move along with a node.** Read its children first, and make sure that each still belongs.
- **Misplaced images.** Moving a node may take an image's general node out of its lineage. The API refuses this and lists the images. Propose new general nodes for them.
- **Unresolved relationships.** Leave these as several children of one node. Do not resolve them from a weakly supported tree.

### Informal "core" groups

When some members of a traditional group fall far from the rest, or are uncertain, the well-supported majority may be given an informal node, such as `core Mustelidae`. Create one only if a published tree supports that clade, and if it would help to place images. Prefer a formal name if one exists for the same content.

## Weighing sources

In order of importance:

1. **Sampling of the taxa in question.** A study of the group itself outweighs a large tree that includes a few of its members.
2. **Kinds of evidence.** For living taxa, prefer studies of many genes or genomes, and those that combine molecular and morphological data. For extinct taxa, prefer those that include both living and extinct relatives.
3. **Size and support.** More taxa and characters are better, but only with strong support for the relationship in question.
4. **Recency.** Prefer newer studies if otherwise comparable. Being new is not enough to overturn several that agree.
5. **Agreement.** Independent studies that agree are stronger than any one.

Cite the publication itself, with a DOI if there is one. A database or encyclopedia is a way to find sources, not a reason by itself to move a node. Do not cite a work that you have not opened. Preprints may be cited as such, but warn the curator if a change depends on one.

**Leave it to the curator**, without a recommendation, if recent studies disagree, or if a change would move a large or well-known group.

## Synonymizing (merging)

Merge two nodes only if they are the same taxon under different names, or ranked taxa with exactly the same content, as described below.

**When unsure, keep them separate.** If sources disagree on whether two species (or other taxa) are distinct, and a published study or a current checklist supports the distinction, propose a node for each. Tell the curator who disagrees.

1. Confirm it with a source. Databases treat many names as synonyms for convenience.
2. Compare their parents, children, links, and images.
3. Choose which to keep. It should be the one with the currently accepted name (a panclade name for a total clade, or otherwise the PhyloCode's, if it has one) and the better placement. The other's names, children, links, and images move to it, and its UUID continues to lead there.
4. Do not merge a subspecies into its species if the species has any other subspecies, even if a database calls it a synonym.

### Ranked taxa with the same content

If two ranked taxa have exactly the same content, it is customary to synonymize them and prefer the name of the lower rank. For example, a monotypic genus is sunk into the same node as its type species.

**The one exception is a species and its subspecies: prefer the name of the species.** A subspecies may be merged into its species if, and only if, it is the only one. Its epithet is then always the same as that of the species, as in `Opisthocomus hoazin hoazin`. If the epithets differ, there is at least one other subspecies, so do not merge them.

- Count every named species, including extinct ones. A genus with one living species is not monotypic if it also has fossil species. Having only one child in PhyloPic is not evidence either, since the others may not have been added yet. The same goes for subspecies: check a current source for any others, including extinct ones.
- This may be reversed later. If another species is named in the genus, propose splitting the genus back out as the parent of both. Likewise, if another subspecies is recognized, propose splitting the first back out as a child of the species.

Merging keeps the names of both nodes. Propose removing the higher-ranked name from the list, unless that would leave no other way to find it:

- **Remove it** if it is part of a name that remains. If `Alpha` is merged into `Alpha beta`, any search for "Alpha" still finds `Alpha beta`.
- **Remove it** if the node has at least one external link with that name. If `Alphidae` is also merged in, check for a link named "Alphidae" with `list_node_externals`.
- **Otherwise, keep it** provisionally, until there is such a link.

The trinomial of an only subspecies can always be removed, since it only repeats the epithet of the species: `Opisthocomus hoazin` is enough to find `Opisthocomus hoazin hoazin`.

Keep the external links of both taxa in every case.

## Splitting

Split a node if it combines taxa that should be separate, such as homonyms, or a species since divided in two.

1. List which names, links, children, and images belong to the new node, and why.
2. Look at each image. Images of a species that was divided often cannot be assigned from the outline. Use the location or notes from the contributor if there are any, and otherwise leave the image where it is and say so.
3. The new node starts with the same parent. Propose another if needed.

## Report

```
Change: <what, with names and UUIDs>
Why: <one or two sentences>
Moves: <number of children and images affected, and any new general nodes>
Sources: <citations with DOIs, and what each supports>
Against it: <evidence or usage to the contrary>
Unsure about: <anything the curator should check>
```
